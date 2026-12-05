import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  OTP_CONFIG,
  OTP_FLOW_COOKIE,
  hashFlowToken,
  compareOTP,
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
    const code = body?.code;

    if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: "Informe um código de 6 dígitos." },
        { status: 400 }
      );
    }

    const token = request.cookies.get(OTP_FLOW_COOKIE)?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Fluxo de verificação não encontrado." },
        { status: 401 }
      );
    }

    const flowTokenHash = hashFlowToken(token);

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

      if (flow.verifiedAt || flow.ticketId) {
        return {
          ok: false as const,
          status: 409,
          error: "Este código já foi utilizado.",
        };
      }

      if (flow.attempts >= OTP_CONFIG.maxAttempts) {
        return {
          ok: false as const,
          status: 429,
          error: "Limite de tentativas atingido. Solicite outro código.",
        };
      }

      if (!flow.codeHash || flow.expiresAt <= now) {
        return {
          ok: false as const,
          status: 410,
          error: "Código inválido ou expirado. Solicite outro código.",
        };
      }

      const valid = compareOTP(
        code,
        flowTokenHash,
        flow.codeHash
      );

      if (!valid) {
        const attempts = flow.attempts + 1;
        const blocked = attempts >= OTP_CONFIG.maxAttempts;

        await tx.emailOTP.update({
          where: {
            id: flow.id,
          },
          data: {
            attempts: {
              increment: 1,
            },
            ...(blocked ? { codeHash: null } : {}),
          },
        });

        return {
          ok: false as const,
          status: blocked ? 429 : 400,
          error: blocked
            ? "Limite de tentativas atingido. Solicite outro código."
            : "Código incorreto.",
          attemptsRemaining: OTP_CONFIG.maxAttempts - attempts,
        };
      }

      await tx.emailOTP.update({
        where: {
          id: flow.id,
        },
        data: {
          verifiedAt: now,
          codeHash: null,
          flowExpiresAt: new Date(
            now.getTime() + OTP_CONFIG.flowExpiresIn
          ),
        },
      });

      return {
        ok: true as const,
      };
    }, {
      isolationLevel: "Serializable",
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error,
          attemptsRemaining: result.attemptsRemaining,
        },
        { status: result.status }
      );
    }

    const response = NextResponse.json(
      {
        message: "E-mail verificado com sucesso.",
        emailVerified: true,
      },
      { status: 200 }
    );

    response.cookies.set(OTP_FLOW_COOKIE, token, {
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

    console.error("Erro interno na verificação do OTP.");

    return NextResponse.json(
      { error: "Erro interno ao verificar código." },
      { status: 500 }
    );
  }
}