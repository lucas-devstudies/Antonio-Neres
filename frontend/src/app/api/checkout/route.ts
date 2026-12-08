
import { NextRequest, NextResponse } from "next/server";
import { Preference } from "mercadopago";
import { prisma } from "@/lib/prisma";
import { mercadoPago } from "@/lib/mercadopago";
import { OTP_FLOW_COOKIE, hashFlowToken } from "@/lib/otp";

export const runtime = "nodejs";

const CHECKOUT_DURATION = 30 * 60 * 1000;

/**
 * @swagger
 * /api/checkout:
 *   post:
 *     tags:
 *       - Checkout
 *     summary: Iniciar checkout de um pedido
 *     description: Cria ou recupera uma preferência do Mercado Pago para o pedido associado ao fluxo OTP.
 *     parameters:
 *       - in: cookie
 *         name: an_otp_flow
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Checkout disponível.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 orderId:
 *                   type: string
 *                   format: uuid
 *                 preferenceId:
 *                   type: string
 *                 checkoutUrl:
 *                   type: string
 *                   format: uri
 *                 expiresAt:
 *                   type: string
 *                   format: date-time
 *       401:
 *         description: Fluxo ausente, inválido ou expirado.
 *       403:
 *         description: Cadastro não autorizado.
 *       404:
 *         description: Pedido não encontrado.
 *       409:
 *         description: Pedido indisponível ou preferência em processamento.
 *       410:
 *         description: Checkout expirado.
 *       502:
 *         description: Falha na comunicação com o Mercado Pago.
 *       500:
 *         description: Erro interno.
 */
export async function POST(request: NextRequest) {
  try {
    if (process.env.MP_ENV !== "production") {
      return NextResponse.json(
        { error: "Ambiente de pagamento não autorizado." },
        { status: 500 }
      );
    }

    const baseUrl = process.env.MP_RETURN_BASE_URL
      ?.replace(/\/+$/, "");

    if (!baseUrl || !baseUrl.startsWith("https://")) {
      return NextResponse.json(
        { error: "URL de retorno não configurada." },
        { status: 500 }
      );
    }

    const token = request.cookies.get(OTP_FLOW_COOKIE)?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Fluxo de verificação não encontrado." },
        { status: 401 }
      );
    }

    const now = new Date();

    const flow = await prisma.emailOTP.findUnique({
      where: {
        flowTokenHash: hashFlowToken(token),
      },
      include: {
        ticket: {
          include: {
            order: true,
          },
        },
      },
    });

    if (!flow || flow.flowExpiresAt <= now) {
      return NextResponse.json(
        { error: "Fluxo inválido ou expirado." },
        { status: 401 }
      );
    }

    const ticket = flow.ticket;

    if (
      !flow.verifiedAt ||
      !ticket ||
      ticket.deleted ||
      !ticket.emailVerified ||
      ticket.email !== flow.email
    ) {
      return NextResponse.json(
        { error: "Cadastro não autorizado." },
        { status: 403 }
      );
    }

    const order = ticket.order;

    if (!order) {
      return NextResponse.json(
        { error: "Pedido não encontrado." },
        { status: 404 }
      );
    }

    if (order.status !== "PENDING") {
      return NextResponse.json(
        { error: "Pedido indisponível para pagamento." },
        { status: 409 }
      );
    }

    if (!Number.isSafeInteger(order.amount) || order.amount <= 0) {
      throw new Error("Valor do pedido inválido.");
    }

    if (order.amount !== 100) {
      return NextResponse.json(
        { error: "Valor não autorizado no ambiente acadêmico." },
        { status: 409 }
      );
    }



    if (
      order.checkoutExpiresAt &&
      order.checkoutExpiresAt <= now
    ) {
      return NextResponse.json(
        { error: "Checkout expirado." },
        { status: 410 }
      );
    }

    const preferenceClient = new Preference(mercadoPago);

    let preferenceId = order.preferenceId;
    let expiresAt = order.checkoutExpiresAt;

    try {
      if (!preferenceId) {
        if (expiresAt) {
          const search = await preferenceClient.search({
            options: {
              external_reference: order.id,
            },
          });

          const matches = (search.elements ?? []).filter(
            (item) => item.external_reference === order.id
          );

          if (matches.length !== 1) {
            return NextResponse.json(
              {
                error:
                  "Preferência em processamento ou aguardando reconciliação.",
              },
              { status: 409 }
            );
          }

          preferenceId = matches[0].id;
        } else {
          expiresAt = new Date(
            now.getTime() + CHECKOUT_DURATION
          );

          const reserved = await prisma.order.updateMany({
            where: {
              id: order.id,
              status: "PENDING",
              preferenceId: null,
              checkoutExpiresAt: null,
            },
            data: {
              checkoutExpiresAt: expiresAt,
            },
          });

          if (reserved.count !== 1) {
            return NextResponse.json(
              {
                error: "Checkout em processamento. Tente novamente.",
              },
              { status: 409 }
            );
          }

          try {
            const preference = await preferenceClient.create({
              body: {
                items: [
                  {
                    id: order.bundle,
                    title: `Pacote ${order.bundle}`,
                    quantity: 1,
                    currency_id: "BRL",
                    unit_price: order.amount / 100,
                  },
                ],
                external_reference: order.id,
                expires: true,
                expiration_date_from: now.toISOString(),
                expiration_date_to: expiresAt.toISOString(),

                back_urls: {
                  success: `${baseUrl}/pagamento/sucesso`,
                  pending: `${baseUrl}/pagamento/pendente`,
                  failure: `${baseUrl}/pagamento/falha`,
                },
                auto_return: "approved",


              },
            });

            if (!preference.id) {
              throw new Error("Preferência sem identificador.");
            }

            preferenceId = preference.id;
          } catch (error) {
            if (
              typeof error === "object" &&
              error !== null &&
              "status" in error &&
              typeof error.status === "number" &&
              [400, 401, 403, 422].includes(error.status)
            ) {
              await prisma.order.updateMany({
                where: {
                  id: order.id,
                  status: "PENDING",
                  preferenceId: null,
                  checkoutExpiresAt: expiresAt,
                },
                data: {
                  checkoutExpiresAt: null,
                },
              });
            }

            throw error;
          }
        }
      }

      const preference = await preferenceClient.get({
        preferenceId,
      });

      if (preference.external_reference !== order.id) {
        throw new Error("Referência externa incompatível.");
      }

      const checkoutUrl = preference.init_point;

      if (!checkoutUrl || !expiresAt) {
        throw new Error("Preferência incompleta.");
      }

      const saved = await prisma.order.updateMany({
        where: {
          id: order.id,
          status: "PENDING",
          checkoutExpiresAt: expiresAt,
          OR: [
            { preferenceId: null },
            { preferenceId },
          ],
        },
        data: {
          preferenceId,
        },
      });

      if (saved.count !== 1) {
        return NextResponse.json(
          { error: "Pedido indisponível para pagamento." },
          { status: 409 }
        );
      }

      if (expiresAt <= new Date()) {
        return NextResponse.json(
          { error: "Checkout expirado." },
          { status: 410 }
        );
      }

      return NextResponse.json(
        {
          orderId: order.id,
          preferenceId,
          checkoutUrl,
          expiresAt,
        },
        {
          status: 200,
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    } catch (error) {
      console.error(
        "Falha na integração Mercado Pago.",
        {
          orderId: order.id,
          status:
            typeof error === "object" &&
              error !== null &&
              "status" in error
              ? error.status
              : undefined,
        }
      );

      return NextResponse.json(
        { error: "Não foi possível iniciar o pagamento." },
        { status: 502 }
      );
    }
  } catch {
    console.error("Erro interno ao iniciar checkout.");

    return NextResponse.json(
      { error: "Erro interno ao iniciar pagamento." },
      { status: 500 }
    );
  }
}
