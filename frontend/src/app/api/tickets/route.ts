
import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { courseBundles } from "@/lib/course-bundle";
import { OTP_FLOW_COOKIE, hashFlowToken } from "@/lib/otp";

export const runtime = "nodejs";

/**
 * @swagger
 * /api/tickets:
 *   post:
 *     tags:
 *       - Tickets
 *     summary: Cadastrar um novo ticket e criar um pedido
 *     description: Cria um Ticket com e-mail previamente verificado e um Order pendente. Requer o cookie HttpOnly do fluxo OTP. O valor é determinado pelo backend.
 *     parameters:
 *       - in: cookie
 *         name: an_otp_flow
 *         required: true
 *         schema:
 *           type: string
 *         description: Token temporário do fluxo de verificação.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - city
 *               - name
 *               - email
 *               - address
 *               - degree
 *               - phone
 *               - bundle
 *             properties:
 *               city:
 *                 type: string
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               address:
 *                 type: string
 *               degree:
 *                 type: string
 *               phone:
 *                 type: string
 *               bundle:
 *                 type: string
 *                 enum: [ONLINE, PRESENTIAL, PRESENTIAL_PREMIUM]
 *               motive:
 *                 type: string
 *               indication:
 *                 type: string
 *     responses:
 *       200:
 *         description: Cadastro anteriormente realizado e recuperado. Retorna a mesma estrutura da resposta 201.
 *       201:
 *         description: Ticket e pedido criados com sucesso.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Cadastro realizado com sucesso.
 *                 ticket:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: uuid
 *                     name:
 *                       type: string
 *                     bundle:
 *                       type: string
 *                     amount:
 *                       type: integer
 *                       description: Valor em centavos.
 *                     status:
 *                       type: string
 *                       enum: [TO_DO, IN_PROGRESS, DONE]
 *                     emailVerified:
 *                       type: boolean
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                 order:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: uuid
 *                     bundle:
 *                       type: string
 *                     amount:
 *                       type: integer
 *                       description: Valor em centavos.
 *                     status:
 *                       type: string
 *                       enum: [PENDING, PAID, CANCELLED]
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *       400:
 *         description: Dados inválidos ou incompletos.
 *       401:
 *         description: Fluxo de verificação ausente, inválido ou expirado.
 *       403:
 *         description: E-mail não verificado ou diferente do endereço autorizado.
 *       409:
 *         description: Conflito de concorrência ou cadastro indisponível.
 *       415:
 *         description: Formato de requisição inválido.
 *       500:
 *         description: Erro interno do servidor.
 */
export async function POST(request: NextRequest) {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return NextResponse.json(
        { error: "Formato de requisição inválido." },
        { status: 415 }
      );
    }

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "JSON inválido." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Dados inválidos." },
        { status: 400 }
      );
    }

    const requiredFields = [
      "city",
      "name",
      "email",
      "address",
      "degree",
      "phone",
      "bundle",
    ] as const;

    for (const field of requiredFields) {
      if (
        typeof body[field] !== "string" ||
        !body[field].trim()
      ) {
        return NextResponse.json(
          { error: `Campo obrigatório inválido: ${field}.` },
          { status: 400 }
        );
      }
    }

    const email = (body.email as string).trim().toLowerCase();

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { error: "E-mail inválido." },
        { status: 400 }
      );
    }

    const bundleId = (body.bundle as string).trim();

    if (!Object.prototype.hasOwnProperty.call(courseBundles, bundleId)) {
      return NextResponse.json(
        { error: "Pacote selecionado inválido." },
        { status: 400 }
      );
    }

    const bundle = courseBundles[
      bundleId as keyof typeof courseBundles
    ];

    const token = request.cookies.get(OTP_FLOW_COOKIE)?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Fluxo de verificação não encontrado." },
        { status: 401 }
      );
    }

    const flowTokenHash = hashFlowToken(token);
    const name = (body.name as string).trim();

    const ticketSelect = {
      id: true,
      name: true,
      bundle: true,
      amount: true,
      status: true,
      emailVerified: true,
      createdAt: true,
      order: {
        select: {
          id: true,
          bundle: true,
          amount: true,
          status: true,
          createdAt: true,
        },
      },
    } as const;

    const result = await prisma.$transaction(async (tx) => {
      const now = new Date();

      const flow = await tx.emailOTP.findUnique({
        where: {
          flowTokenHash,
        },
      });

      if (!flow || flow.flowExpiresAt <= now) {
        return {
          ok: false as const,
          status: 401,
          error: "Fluxo de verificação inválido ou expirado.",
        };
      }

      if (!flow.verifiedAt || flow.email !== email) {
        return {
          ok: false as const,
          status: 403,
          error: "O endereço de e-mail informado não foi verificado.",
        };
      }

      if (flow.ticketId) {
        const existingTicket = await tx.ticket.findFirst({
          where: {
            id: flow.ticketId,
            email,
            emailVerified: true,
            deleted: false,
          },
          select: ticketSelect,
        });

        if (!existingTicket || !existingTicket.order) {
          return {
            ok: false as const,
            status: 409,
            error: "Cadastro anteriormente realizado está indisponível.",
          };
        }

        return {
          ok: true as const,
          created: false,
          ticket: existingTicket,
        };
      }

      const ticket = await tx.ticket.create({
        data: {
          city: (body.city as string).trim(),
          name,
          email,
          address: (body.address as string).trim(),
          degree: (body.degree as string).trim(),
          phone: (body.phone as string).trim(),
          bundle: bundleId,
          amount: bundle.price,
          motive:
            typeof body.motive === "string"
              ? body.motive.trim()
              : "",
          indication:
            typeof body.indication === "string"
              ? body.indication.trim()
              : "",
          status: "TO_DO",
          emailVerified: true,
          order: {
            create: {
              name,
              email,
              bundle: bundleId,
              amount: bundle.price,
              status: "PENDING",
            },
          },
        },
        select: ticketSelect,
      });

      await tx.emailOTP.update({
        where: {
          id: flow.id,
        },
        data: {
          ticketId: ticket.id,
          codeHash: null,
        },
      });

      return {
        ok: true as const,
        created: true,
        ticket,
      };
    }, {
      isolationLevel: "Serializable",
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    const { order, ...ticket } = result.ticket;

    return NextResponse.json(
      {
        message: result.created
          ? "Cadastro realizado com sucesso."
          : "Cadastro anteriormente realizado.",
        ticket,
        order,
      },
      {
        status: result.created ? 201 : 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        { error: "Solicitação concorrente. Tente novamente." },
        { status: 409 }
      );
    }

    console.error("Erro ao criar ticket:", error);

    return NextResponse.json(
      { error: "Erro interno ao realizar o cadastro." },
      { status: 500 }
    );
  }
}

/**
 * @swagger
 * /api/tickets:
 *   get:
 *     tags:
 *       - Tickets
 *     summary: Listar tickets
 *     description: Retorna os tickets ativos, incluindo informações administrativas, observações e situação financeira. Requer autenticação.
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Tickets recuperados com sucesso.
 *       401:
 *         description: Sessão ausente ou inválida.
 *       500:
 *         description: Erro interno ao consultar tickets.
 */
export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user) {
      return NextResponse.json(
        { error: "Acesso não autorizado." },
        { status: 401 }
      );
    }

    const tickets = await prisma.ticket.findMany({
      where: {
        deleted: false,
      },
      orderBy: [
        { status: "asc" },
        { position: "asc" },
        { createdAt: "asc" },
        { id: "asc" },
      ],
      include: {
        updatedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        ticketNote: {
          include: {
            updatedBy: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        order: {
          select: {
            id: true,
            status: true,
            amount: true,
            bundle: true,
            paymentId: true,
            paidAt: true,
            emailSentAt: true,
          },
        },
      },
    });

    return NextResponse.json(
      { tickets },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Erro ao consultar tickets:", error);

    return NextResponse.json(
      { error: "Erro interno ao consultar tickets." },
      { status: 500 }
    );
  }
}