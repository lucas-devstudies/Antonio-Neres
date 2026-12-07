import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
const publicRoutes = [
  { path: "/sign-in", whenAuthenticated: "redirect" },
  { path: "/register", whenAuthenticated: "redirect" },
  { path: "/cadastro", whenAuthenticated: "next" },
  { path: "/pagamento/sucesso", whenAuthenticated: "next" },
  { path: "/pagamento/pendente", whenAuthenticated: "next" },
  { path: "/pagamento/falha", whenAuthenticated: "next" },
  { path: "/", whenAuthenticated: "next" },
] as const;

const validRoutes = [
  "/",
  "/sign-in",
  "/register",
  "/admin",
  "/cadastro",
  "/api-doc",
  "/pagamento/sucesso",
  "/pagamento/pendente",
  "/pagamento/falha",
  "/admin/finance",
  "/admin/kanban",
];

const REDIRECT_WHEN_NOT_AUTHENTICATED_ROUTE = "/sign-in";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (!validRoutes.includes(path)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const publicRoute = publicRoutes.find(
    (route) => route.path === path
  );

  if (publicRoute?.whenAuthenticated === "next") {
    return NextResponse.next();
  }

  try {
    const session = await auth.api.getSession({
      headers: request.headers,
      query: {
        disableCookieCache: true,
        disableRefresh: true,
      },
    });

    const isAuthenticated = Boolean(session?.user);

    if (!isAuthenticated && !publicRoute) {
      return NextResponse.redirect(
        new URL(REDIRECT_WHEN_NOT_AUTHENTICATED_ROUTE, request.url)
      );
    }

    if (
      isAuthenticated &&
      publicRoute?.whenAuthenticated === "redirect"
    ) {
      return NextResponse.redirect(
        new URL("/admin", request.url)
      );
    }

    return NextResponse.next();

  } catch {
    console.error("Erro ao validar sessão no Proxy.");

    return new NextResponse(
      "Não foi possível validar a sessão.",
      { status: 503 }
    );
  }
}

export const config = {
  matcher: [
    "/api-doc",
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};