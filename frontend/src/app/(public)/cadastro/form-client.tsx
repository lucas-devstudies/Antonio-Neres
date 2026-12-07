"use client";

import { Footer } from "@/components/footer";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoveLeftIcon } from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type ApiResponse = {
  error?: string;
  message?: string;
  emailVerified?: boolean;
  resendIn?: number;
  attemptsRemaining?: number;
  checkoutUrl?: string;
};

type TicketPayload = {
  city: string;
  name: string;
  email: string;
  address: string;
  degree: string;
  phone: string;
  bundle: string;
  motive: string;
  indication: string;
};

const bundles = [
  {
    id: "ONLINE",
    name: "Método AN On-line",
    price: "R$ 299,00",
  },
  {
    id: "PRESENTIAL",
    name: "Método AN Presencial",
    price: "R$ 599,00",
  },
  {
    id: "PRESENTIAL_PREMIUM",
    name: "Método AN Presencial Premium",
    price: "R$ 899,00",
  },
];

export default function FormClient() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [email, setEmail] = useState("");
  const [sentEmail, setSentEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [pendingPayload, setPendingPayload] = useState<TicketPayload | null>(null);

  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  const [code, setCode] = useState("");
  const [otpLoading, setOtpLoading] = useState<"send" | "verify" | null>(null);
  const [otpError, setOtpError] = useState("");
  const [otpMessage, setOtpMessage] = useState("");
  const [resendUntil, setResendUntil] = useState(0);
  const [now, setNow] = useState(0);
  const [selectedBundle, setSelectedBundle] = useState(bundles[0].id);

  const normalizedEmail = email.trim().toLowerCase();
  const emailVerified = !!verifiedEmail && verifiedEmail === normalizedEmail;
  const codeSent = !!sentEmail && sentEmail === normalizedEmail;
  const resendRemaining = Math.max(0, Math.ceil((resendUntil - now) / 1000));
  const busy = loading || otpLoading !== null;

  useEffect(() => {
    if (!resendUntil) return;

    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= resendUntil) window.clearInterval(timer);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [resendUntil]);

  function handleEmailChange(value: string) {
    setEmail(value);
    if (value.trim().toLowerCase() !== normalizedEmail) {
      setVerifiedEmail("");
      setSentEmail("");
      setCode("");
      setOtpError("");
      setOtpMessage("");
      setError("");
    }
  }

  function startResendTimer(seconds: number) {
    const current = Date.now();
    setNow(current);
    setResendUntil(current + seconds * 1000);
  }

  async function sendVerificationCode(targetEmail: string): Promise<boolean> {
    if (
      targetEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)
    ) {
      setError("Informe um e-mail válido.");
      return false;
    }

    setOtpLoading("send");
    setOtpError("");
    setOtpMessage("");
    setError("");

    try {
      const response = await fetch("/api/email/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data: ApiResponse = await response.json();

      if (typeof data.resendIn === "number" && data.resendIn > 0) {
        startResendTimer(data.resendIn);
      }

      if (response.ok || response.status === 502) {
        setSentEmail(targetEmail);
        setVerifiedEmail("");
        setCode("");
      }

      if (!response.ok) {
        throw new Error(data.error ?? "Não foi possível enviar o código.");
      }

      setOtpMessage("Código enviado. Confira seu e-mail. Validade: 5 minutos.");
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao enviar código.";
      setOtpError(message);
      setError(message);
      return false;
    } finally {
      setOtpLoading(null);
    }
  }

  async function completeRegistrationAndCheckout(payload: TicketPayload) {
    setLoading(true);
    setError("");

    try {
      if (!success) {
        const response = await fetch("/api/tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data: ApiResponse = await response.json();

        if (!response.ok) {
          if ([401, 403].includes(response.status)) {
            setVerifiedEmail("");
            setSentEmail("");
            setCode("");
            setOtpMessage("");
          }
          throw new Error(data.error ?? "Não foi possível realizar o cadastro.");
        }

        setSuccess(true);
      }

      const checkoutResponse = await fetch("/api/checkout", {
        method: "POST",
      });
      const checkout: ApiResponse = await checkoutResponse.json();

      if (!checkoutResponse.ok || !checkout.checkoutUrl) {
        throw new Error(checkout.error ?? "Não foi possível iniciar o pagamento.");
      }

      const url = new URL(checkout.checkoutUrl);
      if (url.protocol !== "https:") {
        throw new Error("URL de pagamento inválida.");
      }

      window.location.assign(url.href);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro ao continuar.");
      setLoading(false);
    }
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const formData = new FormData(event.currentTarget);
    const payload: TicketPayload = {
      city: String(formData.get("city") ?? "").trim(),
      name: String(formData.get("name") ?? "").trim(),
      email: normalizedEmail,
      address: String(formData.get("address") ?? "").trim(),
      degree: String(formData.get("degree") ?? "").trim(),
      phone: String(formData.get("phone") ?? "").trim(),
      bundle: selectedBundle,
      motive: String(formData.get("motive") ?? "").trim(),
      indication: String(formData.get("indication") ?? "").trim(),
    };

    setPendingPayload(payload);

    // Se já verificou esse e-mail ou o cadastro já foi salvo, segue direto
    if (success || emailVerified) {
      await completeRegistrationAndCheckout(payload);
      return;
    }

    // Se ainda não enviou (ou já expirou o tempo de reenvio), dispara o código e abre o modal
    if (!codeSent || resendRemaining === 0) {
      const sent = await sendVerificationCode(normalizedEmail);
      if (!sent && !codeSent) return;
    }

    setVerifyDialogOpen(true);
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || success || emailVerified) return;

    if (!/^\d{6}$/.test(code)) {
      setOtpError("Informe um código de 6 dígitos.");
      return;
    }

    setOtpLoading("verify");
    setOtpError("");
    setOtpMessage("");
    setError("");

    try {
      const response = await fetch("/api/email/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data: ApiResponse = await response.json();

      if (!response.ok || data.emailVerified !== true) {
        const remaining =
          typeof data.attemptsRemaining === "number"
            ? ` Tentativas restantes: ${data.attemptsRemaining}.`
            : "";

        if ([401, 410, 429].includes(response.status)) {
          setSentEmail("");
          setCode("");
        }

        throw new Error((data.error ?? "Não foi possível verificar o e-mail.") + remaining);
      }

      setVerifiedEmail(normalizedEmail);
      setCode("");
      setOtpMessage("E-mail verificado com sucesso!");
      setVerifyDialogOpen(false);
      setOtpLoading(null);

      // Assim que o e-mail for validado, conclui a inscrição e vai para o checkout
      if (pendingPayload) {
        await completeRegistrationAndCheckout(pendingPayload);
      }
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Erro ao verificar código.");
      setOtpLoading(null);
    }
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 w-full mt-20 h-auto max-w-screen py-4 px-2 flex flex-col gap-12 items-center sm:items-start">
        <div className="mx-auto max-w-3xl">
          <Link href="/">
            <MoveLeftIcon className="h-10 w-10 border border-border p-2 rounded-full hover:bg-gray-300" />
          </Link>
          <header className="mb-8 text-center">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.25em] text-primary">
              Antonio Neres
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Comece sua jornada
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-zinc-600">
              Preencha seus dados e escolha o pacote mais adequado para você.
            </p>
          </header>

          <form
            onSubmit={handleFormSubmit}
            className="space-y-8 rounded-2xl border dark:bg-white/5 p-5 shadow-2xl shadow-emerald-950/20 sm:p-8"
          >
            <fieldset disabled={busy || success} className="min-w-0 space-y-8">
              <section>
                <h2 className="mb-5 text-lg font-semibold">Dados pessoais</h2>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="name">Nome completo *</label>
                    <input
                      id="name"
                      className="rounded-xl border border-border p-2"
                      name="name"
                      autoComplete="name"
                      placeholder="Seu nome completo"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="email">E-mail *</label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      className="rounded-xl border border-border p-2"
                      autoComplete="email"
                      placeholder="voce@exemplo.com"
                      value={email}
                      onChange={(event) => handleEmailChange(event.target.value)}
                      maxLength={254}
                      required
                    />
                    {emailVerified && (
                      <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        E-mail verificado
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="phone">Telefone *</label>
                    <input
                      id="phone"
                      name="phone"
                      className="rounded-xl border border-border p-2"
                      type="tel"
                      autoComplete="tel"
                      placeholder="(92) 99999-9999"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="city">Cidade *</label>
                    <input
                      id="city"
                      name="city"
                      className="rounded-xl border border-border p-2"
                      autoComplete="address-level2"
                      placeholder="Sua cidade"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="degree">Escolaridade *</label>
                    <select
                      id="degree"
                      name="degree"
                      className="rounded-xl border border-border p-2"
                      defaultValue=""
                      required
                    >
                      <option value="" disabled>
                        Selecione sua escolaridade
                      </option>
                      <option value="Ensino fundamental incompleto">
                        Ensino fundamental incompleto
                      </option>
                      <option value="Ensino fundamental completo">
                        Ensino fundamental completo
                      </option>
                      <option value="Ensino médio incompleto">
                        Ensino médio incompleto
                      </option>
                      <option value="Ensino médio completo">
                        Ensino médio completo
                      </option>
                      <option value="Ensino superior incompleto">
                        Ensino superior incompleto
                      </option>
                      <option value="Ensino superior completo">
                        Ensino superior completo
                      </option>
                      <option value="Pós-graduação">Pós-graduação</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="address">Endereço *</label>
                    <input
                      id="address"
                      name="address"
                      className="rounded-xl border border-border p-2"
                      autoComplete="street-address"
                      placeholder="Rua, número e bairro"
                      required
                    />
                  </div>
                </div>
              </section>

              <div className="h-px bg-zinc-800" />

              <section>
                <h2 className="mb-2 text-lg font-semibold">Escolha seu pacote</h2>
                <p className="mb-5 text-sm text-zinc-400">
                  Selecione a opção mais adequada para você.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {bundles.map((bundle) => {
                    const isSelected = selectedBundle === bundle.id;

                    return (
                      <label key={bundle.id} className="relative cursor-pointer">
                        <input
                          className="peer sr-only"
                          type="radio"
                          name="bundle"
                          value={bundle.id}
                          checked={isSelected}
                          onChange={() => setSelectedBundle(bundle.id)}
                          required
                        />

                        <div
                          className={`h-full rounded-xl border p-5 transition peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400 ${
                            isSelected
                              ? "border-2 border-green-800 bg-primary/90 text-white"
                              : "bg-kanban"
                          }`}
                        >
                          <span
                            className={`text-sm font-medium ${
                              isSelected ? "text-white/90" : "text-black/50 dark:text-white"
                            }`}
                          >
                            {bundle.name}
                          </span>
                          <p
                            className={`mt-2 text-3xl font-bold ${
                              isSelected ? "text-white" : "text-black/90 dark:text-white"
                            }`}
                          >
                            {bundle.price}
                          </p>
                          <p
                            className={`mt-4 text-sm font-medium ${
                              isSelected ? "text-white" : "text-primary"
                            }`}
                          >
                            {isSelected ? "Selecionado" : "Clique para selecionar"}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>

              <div className="h-px bg-zinc-800" />

              <section className="flex flex-col gap-1">
                <h2 className="mb-5 text-lg font-semibold">
                  Informações adicionais
                  <span className="ml-2 text-sm font-normal text-zinc-500">
                    (opcional)
                  </span>
                </h2>

                <div className="space-y-5">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="motive">Por que deseja fazer o curso?</label>
                    <textarea
                      id="motive"
                      name="motive"
                      className="rounded-lg border border-border p-2"
                      rows={3}
                      placeholder="Conte um pouco sobre seus objetivos..."
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="indication">Quem indicou nosso curso?</label>
                    <input
                      id="indication"
                      name="indication"
                      className="rounded-lg border border-border p-2"
                      placeholder="Nome de quem indicou, se houver"
                    />
                  </div>
                </div>
              </section>
            </fieldset>

            {success && (
              <div
                role="status"
                className="rounded-lg border border-white/20 bg-emerald-950/50 p-4 text-sm text-emerald-300"
              >
                Cadastro realizado com sucesso!{" "}
                {loading
                  ? "Preparando pagamento..."
                  : "Você pode continuar para o pagamento sem refazer o cadastro."}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-900 bg-red-950/50 p-4 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-primary/90 px-5 py-4 font-semibold text-white transition hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:cursor-not-allowed disabled:opacity-60"
            >
              {otpLoading === "send"
                ? "Enviando código..."
                : loading
                  ? success
                    ? "Preparando pagamento..."
                    : "Enviando cadastro..."
                  : success
                    ? "Tentar pagamento novamente"
                    : "Realizar cadastro e pagar"}
            </button>

            <p className="text-center text-xs leading-relaxed text-zinc-500">
              Ao enviar o formulário, seus dados serão registrados e você será
              direcionado ao Mercado Pago para realizar o pagamento.
            </p>
          </form>
        </div>
      </main>

      <Dialog
        open={verifyDialogOpen}
        onOpenChange={(open) => {
          if (!busy) setVerifyDialogOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleVerifyCode} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Verifique seu e-mail</DialogTitle>
              <DialogDescription>
                Enviamos um código de 6 dígitos para{" "}
                <span className="font-medium text-foreground">
                  {normalizedEmail}
                </span>
                . Confirme abaixo para concluir sua inscrição.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor="otp-code">Código de verificação</Label>
              <Input
                id="otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="000000"
                className="text-center text-lg tracking-widest"
                autoFocus
              />
            </div>

            {otpMessage && (
              <p
                role="status"
                className="text-sm text-emerald-700 dark:text-emerald-300"
              >
                {otpMessage}
              </p>
            )}

            {otpError && (
              <p role="alert" className="text-sm text-red-700 dark:text-red-300">
                {otpError}
              </p>
            )}

            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
              <Button
                type="button"
                variant="outline"
                disabled={busy || resendRemaining > 0}
                onClick={() => void sendVerificationCode(normalizedEmail)}
              >
                {otpLoading === "send"
                  ? "Reenviando..."
                  : resendRemaining > 0
                    ? `Reenviar em ${resendRemaining}s`
                    : "Reenviar código"}
              </Button>

              <div className="flex gap-2 justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setVerifyDialogOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={busy || code.length !== 6}
                >
                  {otpLoading === "verify"
                    ? "Verificando..."
                    : "Confirmar e continuar"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Footer />
    </>
  );
}