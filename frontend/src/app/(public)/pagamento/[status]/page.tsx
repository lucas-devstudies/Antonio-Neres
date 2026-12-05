
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CheckCircle2,
  Clock3,
  XCircle,
  MessageCircle,
} from "lucide-react";

const paymentStates = {
  sucesso: {
    title: "Pagamento realizado!",
    description:
      "Recebemos seu retorno do Mercado Pago. Após a confirmação do pagamento, seu comprovante será enviado por e-mail.",
    color: "text-emerald-500",
    icon: CheckCircle2,
    message:
      "Olá! Realizei meu cadastro no Método AN e gostaria de acompanhar meu pagamento.",
  },
  pendente: {
    title: "Pagamento pendente",
    description:
      "Seu pagamento está aguardando aprovação. Assim que for confirmado, você receberá seu comprovante por e-mail.",
    color: "text-amber-500",
    icon: Clock3,
    message:
      "Olá! Realizei meu cadastro no Método AN e gostaria de consultar meu pagamento pendente.",
  },
  falha: {
    title: "Pagamento não concluído",
    description:
      "Não foi possível concluir seu pagamento. Entre em contato com nossa equipe para receber orientações.",
    color: "text-red-500",
    icon: XCircle,
    message:
      "Olá! Realizei meu cadastro no Método AN, mas não consegui concluir o pagamento.",
  },
};

export function generateStaticParams() {
  return Object.keys(paymentStates).map(status => ({
    status,
  }));
}

export default async function PaymentPage({
  params,
}: {
  params: Promise<{ status: string }>;
}) {
  const { status } = await params;

  if (
    status !== "sucesso" &&
    status !== "pendente" &&
    status !== "falha"
  ) {
    notFound();
  }

  const state = paymentStates[status];
  const Icon = state.icon;

  const phone = process.env.WHATSAPP_NUMBER ?? "";

  const whatsappUrl = /^\d{10,15}$/.test(phone)
    ? `https://wa.me/${phone}?text=${encodeURIComponent(state.message)}`
    : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-4 dark:bg-black">
      <div className="w-full max-w-lg rounded-2xl border p-8 text-center shadow-2xl shadow-emerald-950/20 dark:bg-white/5">

        <p className="mb-6 text-sm font-semibold uppercase tracking-[0.25em] text-primary">
          Antonio Neres
        </p>

        <Icon
          className={`mx-auto mb-6 h-20 w-20 ${state.color}`}
        />

        <h1 className="mb-4 text-3xl font-bold">
          {state.title}
        </h1>

        <p className="mb-8 text-sm leading-relaxed text-zinc-500">
          {state.description}
        </p>

        <div className="flex flex-col gap-3">

          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-4 font-semibold text-white transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-5 w-5" />
              Falar pelo WhatsApp
            </a>
          )}

          <Link
            href="/"
            className="rounded-xl border border-border px-5 py-4 font-semibold transition hover:bg-zinc-500/10"
          >
            Voltar à página inicial
          </Link>

        </div>
      </div>
    </main>
  );
}
