
import { NextResponse } from "next/server";
import {
    Payment,
    WebhookSignatureValidator,
    InvalidWebhookSignatureError,
} from "mercadopago";
import { mercadoPago } from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";
import { generateReceipt } from "@/lib/receipt";
import { sendEmail } from "@/lib/email";

export const runtime = "nodejs";

async function sendReceipt(orderId: string, paymentId: string) {
    await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
            SELECT id FROM "order"
            WHERE id = ${orderId}
            FOR UPDATE NOWAIT
        `;

        const order = await tx.order.findUnique({
            where: { id: orderId },
        });

        if (
            !order ||
            order.status !== "PAID" ||
            order.paymentId !== paymentId ||
            !order.paidAt
        ) {
            throw new Error("Pedido não confirmado.");
        }

        if (order.emailSentAt) {
            return;
        }

        const pdf = await generateReceipt({
            orderId: order.id,
            paymentId,
            name: order.name,
            bundle: order.bundle,
            amount: order.amount,
            paidAt: order.paidAt,
        });

        await sendEmail({
            to: order.email,
            subject: "Antonio Neres - Pagamento confirmado",
            text:
                `Olá, ${order.name}!\n\n` +
                "Seu pagamento foi confirmado com sucesso.\n" +
                "Segue o comprovante de pagamento em anexo.",
            attachments: [
                {
                    filename: `comprovante-${order.id}.pdf`,
                    content: pdf,
                    contentType: "application/pdf",
                },
            ],
        });

        await tx.order.update({
            where: { id: order.id },
            data: {
                emailSentAt: new Date(),
            },
        });
    }, {
        isolationLevel: "ReadCommitted",
        timeout: 30000,
    });
}

/**
 * @swagger
 * /api/webhooks/mercadopago:
 *   post:
 *     tags:
 *       - Webhooks
 *     summary: Processar notificações do Mercado Pago
 *     description: Valida a assinatura da notificação, consulta o pagamento em produção, confirma o pedido de forma idempotente e envia o comprovante PDF por e-mail. O ambiente acadêmico aceita exclusivamente pagamentos de R$ 1,00.
 *     responses:
 *       200:
 *         description: Notificação processada ou ignorada.
 *       400:
 *         description: Identificador de pagamento inválido.
 *       401:
 *         description: Assinatura inválida.
 *       409:
 *         description: Inconsistência financeira ou valor não autorizado.
 *       500:
 *         description: Erro interno no processamento ou no envio do comprovante.
 */
export async function POST(request: Request) {
    const url = new URL(request.url);
    const type = url.searchParams.get("type");
    const dataId = url.searchParams.get("data.id");

    if (type !== "payment") {
        return NextResponse.json({ received: true });
    }

    if (!dataId || !/^\d+$/.test(dataId)) {
        return NextResponse.json(
            { error: "Identificador de pagamento inválido." },
            { status: 400 }
        );
    }

    const secret = process.env.MP_WEBHOOK_SECRET;
    const collectorId = process.env.MP_COLLECTOR_ID;

    if (
        !secret ||
        !collectorId ||
        process.env.MP_ENV !== "production"
    ) {
        console.error("Configuração do webhook inválida.");

        return NextResponse.json(
            { error: "Configuração do webhook inválida." },
            { status: 500 }
        );
    }

    try {
        WebhookSignatureValidator.validate({
            xSignature: request.headers.get("x-signature") ?? "",
            xRequestId: request.headers.get("x-request-id") ?? "",
            dataId,
            secret,
            toleranceSeconds: 300,
        });
    } catch (error) {
        if (error instanceof InvalidWebhookSignatureError) {
            return NextResponse.json(
                { error: "Assinatura inválida." },
                { status: 401 }
            );
        }

        console.error("Erro ao validar assinatura do webhook.");

        return NextResponse.json(
            { error: "Falha na validação da assinatura." },
            { status: 500 }
        );
    }

    try {
        const paymentClient = new Payment(mercadoPago);
        const payment = await paymentClient.get({ id: dataId });

        if (payment.status !== "approved") {
            return NextResponse.json({
                received: true,
                reason: "payment_not_approved",
            });
        }

        if (
            payment.id == null ||
            String(payment.id) !== dataId ||
            !payment.external_reference ||
            payment.transaction_amount == null ||
            !payment.date_approved
        ) {
            return NextResponse.json(
                { error: "Dados do pagamento incompletos." },
                { status: 409 }
            );
        }

        const paymentId = String(payment.id);
        const paidAt = new Date(payment.date_approved);

        if (Number.isNaN(paidAt.getTime())) {
            return NextResponse.json(
                { error: "Data de aprovação inválida." },
                { status: 409 }
            );
        }

        const order = await prisma.order.findUnique({
            where: {
                id: payment.external_reference,
            },
        });

        if (!order) {
            return NextResponse.json({
                received: true,
                reason: "order_not_found",
            });
        }


        if (
            order.amount !== 100 ||
            Number(payment.transaction_amount) !== order.amount / 100 ||
            payment.currency_id !== "BRL" ||
            String(payment.collector_id) !== collectorId ||
            payment.live_mode !== true ||
            !order.checkoutExpiresAt
        ) {
            console.error("Inconsistência nos dados do pagamento.", {
                orderId: order.id,
                paymentId,
            });

            return NextResponse.json(
                { error: "Pagamento incompatível com o pedido." },
                { status: 409 }
            );
        }

        const updated = await prisma.order.updateMany({
            where: {
                id: order.id,
                status: "PENDING",
                paymentId: null,
            },
            data: {
                status: "PAID",
                paymentId,
                paidAt,
            },
        });

        if (updated.count === 1) {
            console.log("Pedido confirmado.", {
                orderId: order.id,
                paymentId,
            });
        }

        if (updated.count === 0) {
            const currentOrder = await prisma.order.findUnique({
                where: {
                    id: order.id,
                },
            });

            if (
                currentOrder?.status !== "PAID" ||
                currentOrder.paymentId !== paymentId
            ) {
                console.error("Conflito financeiro. Requer reconciliação.", {
                    orderId: order.id,
                    paymentId,
                });

                return NextResponse.json(
                    { error: "Conflito no processamento do pagamento." },
                    { status: 409 }
                );
            }
        }

        await sendReceipt(order.id, paymentId);

        return NextResponse.json({
            received: true,
            orderConfirmed: updated.count === 1,
            orderId: order.id,
        });
    } catch (error) {
        console.error("Erro ao processar pagamento.", {
            code:
                typeof error === "object" &&
                    error !== null &&
                    "code" in error
                    ? error.code
                    : undefined,
        });

        return NextResponse.json(
            { error: "Não foi possível processar o pagamento." },
            { status: 500 }
        );
    }
}
