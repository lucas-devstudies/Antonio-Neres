
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type DashboardData = {
  tickets: {
    total: number;
    verified: number;
    toDo: number;
    inProgress: number;
    done: number;
  };
  orders: {
    total: number;
    pending: number;
    paid: number;
    cancelled: number;
  };
  financial: {
    revenue: number;
    pending: number;
    conversionRate: number;
  };
  bundles: {
    bundle: string;
    sales: number;
    revenue: number;
  }[];
};

const bundleNames: Record<string, string> = {
  ONLINE: "On-line",
  PRESENTIAL: "Presencial",
  PRESENTIAL_PREMIUM: "Presencial Premium",
};

function currency(value: number) {
  return (value / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/dashboard", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error ?? "Falha ao carregar dashboard.");
        }

        setData(result);
      } catch (error) {
        setError(
          error instanceof Error
            ? error.message
            : "Erro ao consultar dashboard."
        );
      }
    }

    load();
  }, []);

  if (error) {
    return <p role="alert" className="p-6 text-red-500">{error}</p>;
  }

  if (!data) {
    return <p className="p-6">Carregando dashboard...</p>;
  }

  const metrics = [
    {
      label: "Receita confirmada",
      value: currency(data.financial.revenue),
    },
    {
      label: "Valor pendente",
      value: currency(data.financial.pending),
    },
    {
      label: "Alunos cadastrados",
      value: data.tickets.total,
    },
    {
      label: "Conversão de pedidos",
      value: `${data.financial.conversionRate.toFixed(1)}%`,
    },
    {
      label: "E-mails verificados",
      value: data.tickets.verified,
    },
    {
      label: "Pagamentos aprovados",
      value: data.orders.paid,
    },
    {
      label: "Pedidos pendentes",
      value: data.orders.pending,
    },
    {
      label: "Pedidos cancelados",
      value: data.orders.cancelled,
    },
  ];

  const statuses = [
    {
      label: "A Fazer",
      value: data.tickets.toDo,
      color: "bg-zinc-500",
    },
    {
      label: "Em Progresso",
      value: data.tickets.inProgress,
      color: "bg-amber-500",
    },
    {
      label: "Concluído",
      value: data.tickets.done,
      color: "bg-emerald-500",
    },
  ];

  return (
    <main className="flex flex-col gap-6 w-full h-full bg-kanban p-4 rounded-lg overflow-auto">

      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>

        <Link
          href="/admin"
          className="rounded-lg border border-border px-4 py-2"
        >
          Registro de Alunos
        </Link>
      </header>

      <p className="text-sm text-foreground/60">
        Ambiente acadêmico — indicadores incluem pagamentos de teste.
      </p>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(metric => (
          <div
            key={metric.label}
            className="rounded-xl border border-border bg-background p-5"
          >
            <p className="text-sm text-foreground/60">
              {metric.label}
            </p>

            <p className="mt-2 text-2xl font-bold">
              {metric.value}
            </p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">

        <div className="rounded-xl border border-border bg-background p-6">
          <h2 className="mb-6 text-lg font-semibold">
            Situação dos cadastros
          </h2>

          <div className="space-y-5">
            {statuses.map(status => (
              <div key={status.label}>
                <div className="mb-2 flex justify-between text-sm">
                  <span>{status.label}</span>
                  <span>{status.value}</span>
                </div>

                <div className="h-3 overflow-hidden rounded-full bg-zinc-500/20">
                  <div
                    className={`h-full rounded-full ${status.color}`}
                    style={{
                      width: `${
                        data.tickets.total
                          ? status.value / data.tickets.total * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background p-6">
          <h2 className="mb-6 text-lg font-semibold">
            Vendas por pacote
          </h2>

          {!data.bundles.length && (
            <p className="text-sm text-foreground/60">
              Nenhuma venda confirmada.
            </p>
          )}

          <div className="space-y-5">
            {data.bundles.map(bundle => (
              <div key={bundle.bundle}>
                <div className="mb-2 flex justify-between gap-2 text-sm">
                  <span>
                    {bundleNames[bundle.bundle] ?? bundle.bundle}
                  </span>
                  <span>{bundle.sales} venda(s)</span>
                </div>

                <div className="h-3 overflow-hidden rounded-full bg-zinc-500/20">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${
                        data.orders.paid
                          ? bundle.sales / data.orders.paid * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>

                <p className="mt-2 text-sm font-medium">
                  {currency(bundle.revenue)}
                </p>
              </div>
            ))}
          </div>
        </div>

      </section>
    </main>
  );
}
