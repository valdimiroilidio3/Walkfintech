"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";

export default function VerificarCodigoPage() {
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [challengeId, setChallengeId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  async function sendChallenge() {
    setResending(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login-otp/send", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.challengeId) {
        setChallengeId(data.challengeId);
        setCooldown(60);
      }
    } finally {
      setResending(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void sendChallenge();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  function handleChange(idx: number, val: string) {
    const clean = val.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[idx] = "";
      setDigits(next);
      return;
    }
    if (clean.length > 1) {
      // Paste support
      const sliced = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      sliced.forEach((d, i) => {
        next[i] = d;
      });
      setDigits(next);
      const focusIdx = Math.min(5, sliced.length - 1);
      inputsRef.current[focusIdx]?.focus();
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (idx < 5) {
      inputsRef.current[idx + 1]?.focus();
    }
  }

  async function handleVerify() {
    const code = digits.join("");
    if (code.length !== 6) {
      setError("Introduz os 6 dígitos do código.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Código inválido.");
      }
      setSuccess(true);
      router.push("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Código inválido.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#050505] px-4 text-[#F5F7F6]">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0E1110] p-7 shadow-2xl">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#008542]/20 text-[#56F1A3]">
          <ShieldCheck className="h-6 w-6" />
        </div>

        <h1 className="text-2xl font-bold tracking-tight">Confirma que és tu</h1>
        <p className="mt-1.5 text-sm text-white/65">
          Enviámos um código de segurança para o teu email.
        </p>

        <div className="my-6 grid grid-cols-6 gap-2">
          {digits.map((d, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputsRef.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={d}
              onChange={(e) => handleChange(idx, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !digits[idx] && idx > 0) {
                  inputsRef.current[idx - 1]?.focus();
                }
              }}
              aria-label={`Dígito ${idx + 1}`}
              className="h-14 w-full rounded-2xl border border-white/15 bg-white/5 text-center text-xl font-bold tabular-nums text-white focus:border-[#008542] focus:outline-none"
            />
          ))}
        </div>

        {error && (
          <p className="mb-4 rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-300">
            {error}
          </p>
        )}
        {success && (
          <p className="mb-4 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-300">
            Código validado. A entrar…
          </p>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleVerify()}
          className="w-full rounded-2xl bg-[#008542] py-3 text-sm font-bold text-white transition-colors hover:bg-[#006E36] disabled:opacity-50"
        >
          {loading ? "A verificar…" : "Verificar e entrar"}
        </button>

        <div className="mt-5 flex items-center justify-between text-xs text-white/60">
          <button
            type="button"
            disabled={cooldown > 0 || resending}
            onClick={() => void sendChallenge()}
            className="font-semibold text-[#56F1A3] disabled:opacity-50"
          >
            {cooldown > 0
              ? `Reenviar código (${cooldown}s)`
              : "Reenviar código"}
          </button>
          <Link href="/entrar" className="hover:text-white">
            Voltar ao login
          </Link>
        </div>
      </div>
    </main>
  );
}
