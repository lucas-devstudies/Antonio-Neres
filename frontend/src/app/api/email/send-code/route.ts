import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import {
  OTP_CONFIG,
  OTP_FLOW_COOKIE,
  generateOTP,
  generateFlowToken,
  hashFlowToken,
  hashOTP,
} from "@/lib/otp";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return NextResponse.json(
        { error: "Formato de requisição inválido." },
        { status: 415 }
      );
    }

    const body = await request.json().catch(() => null);

    const email =
      typeof body?.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { error: "Endereço de e-mail inválido." },
        { status: 400 }
      );
    }

    const currentToken =
      request.cookies.get(OTP_FLOW_COOKIE)?.value;

    const result = await prisma.$transaction(async (tx) => {
      const now = new Date();

      const currentFlow = currentToken
        ? await tx.emailOTP.findUnique({
            where: {
              flowTokenHash: hashFlowToken(currentToken),
            },
          })
        : null;

      const activeFlow =
        currentFlow &&
        currentFlow.email === email &&
        currentFlow.flowExpiresAt > now
          ? currentFlow
          : null;

      if (
        activeFlow &&
        (activeFlow.verifiedAt || activeFlow.ticketId)
      ) {
        return {
          ok: false as const,
          status: 409,
          error: "Este fluxo já foi verificado.",
        };
      }

      if (
        activeFlow &&
        activeFlow.sendCount >= OTP_CONFIG.maxSends
      ) {
        return {
          ok: false as const,
          status: 429,
          error: "Limite de envios atingido.",
        };
      }

      const recent = await tx.emailOTP.aggregate({
        where: {
          email,
          lastIssuedAt: {
            gte: new Date(
              now.getTime() - OTP_CONFIG.flowExpiresIn
            ),
          },
        },
        _sum: {
          sendCount: true,
        },
        _max: {
          lastIssuedAt: true,
        },
      });

      if (
        (recent._sum.sendCount ?? 0) >= OTP_CONFIG.maxSends
      ) {
        return {
          ok: false as const,
          status: 429,
          error: "Limite de envios para este e-mail atingido.",
        };
      }

      if (
        recent._max.lastIssuedAt &&
        now.getTime() -
          recent._max.lastIssuedAt.getTime() <
          OTP_CONFIG.resendInterval
      ) {
        return {
          ok: false as const,
          status: 429,
          error: "Aguarde 60 segundos para solicitar outro código.",
        };
      }

      const token =
        activeFlow && currentToken
          ? currentToken
          : generateFlowToken();

      const flowTokenHash = hashFlowToken(token);
      const code = generateOTP();
      const codeHash = hashOTP(code, flowTokenHash);

      const flowExpiresAt = new Date(
        now.getTime() + OTP_CONFIG.flowExpiresIn
      );

      const expiresAt = new Date(
        now.getTime() + OTP_CONFIG.expiresIn
      );

      if (activeFlow) {
        await tx.emailOTP.update({
          where: {
            id: activeFlow.id,
          },
          data: {
            codeHash,
            attempts: 0,
            sendCount: {
              increment: 1,
            },
            lastIssuedAt: now,
            expiresAt,
            flowExpiresAt,
          },
        });
      } else {
        if (currentFlow && !currentFlow.ticketId) {
          await tx.emailOTP.update({
            where: {
              id: currentFlow.id,
            },
            data: {
              codeHash: null,
              flowExpiresAt: now,
            },
          });
        }

        await tx.emailOTP.create({
          data: {
            email,
            codeHash,
            expiresAt,
            flowTokenHash,
            flowExpiresAt,
          },
        });
      }

      return {
        ok: true as const,
        token,
        code,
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

    let response: NextResponse;

    try {
      await sendEmail({
        to: email,
        subject: "Antonio Neres - Verificação de e-mail",
        text:
          `Seu código de verificação é: ${result.code}\n\n` +
          "O código possui validade de 5 minutos.\n" +
          "Caso não tenha solicitado, ignore esta mensagem.",
        html: `
          <h2>Antonio Neres</h2>
          <p>Seu código de verificação é:</p>
          <h1>${result.code}</h1>
          <p>O código possui validade de 5 minutos.</p>
          <p>Caso não tenha solicitado, ignore esta mensagem.</p>
        `,
      });

      response = NextResponse.json(
        {
          message: "Código enviado com sucesso.",
          expiresIn: OTP_CONFIG.expiresIn / 1000,
          resendIn: OTP_CONFIG.resendInterval / 1000,
        },
        { status: 200 }
      );
    } catch {
      console.error("Falha no envio do e-mail OTP.");

      response = NextResponse.json(
        {
          error: "Não foi possível confirmar o envio do código.",
          resendIn: OTP_CONFIG.resendInterval / 1000,
        },
        { status: 502 }
      );
    }

    response.cookies.set(OTP_FLOW_COOKIE, result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api",
      maxAge: OTP_CONFIG.flowExpiresIn / 1000,
    });

    return response;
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

    console.error("Erro interno na emissão do OTP.");

    return NextResponse.json(
      { error: "Erro interno ao solicitar código." },
      { status: 500 }
    );
  }
}