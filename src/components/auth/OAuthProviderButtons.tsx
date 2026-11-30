"use client";

import { useState } from "react";
import { Loader2, Mail } from "lucide-react";

export interface ClientAuthProvidersStatus {
  google: { configured: boolean };
  apple: { configured: boolean };
  email: {
    configured: true;
    transactionalEmailConfigured: boolean;
  };
}

export const DEFAULT_PROVIDERS_STATUS: ClientAuthProvidersStatus = {
  google: { configured: false },
  apple: { configured: false },
  email: {
    configured: true,
    transactionalEmailConfigured: false,
  },
};

function GoogleIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.76H1.41v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.41 14.33A7.2 7.2 0 0 1 5.03 12c0-.81.14-1.6.38-2.33V6.58H1.41a12 12 0 0 0 0 10.84l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.35.61 4.6 1.8l3.45-3.45C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.41 6.58l4 3.09A7.17 7.17 0 0 1 12 4.75Z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M16.37 12.69c-.02-2.16 1.77-3.2 1.85-3.25-1.01-1.48-2.58-1.68-3.13-1.7-1.32-.14-2.6.79-3.28.79-.68 0-1.72-.77-2.84-.75-1.45.02-2.8.85-3.54 2.15-1.52 2.64-.39 6.54 1.08 8.67.72 1.04 1.58 2.21 2.71 2.17 1.09-.04 1.5-.7 2.82-.7 1.31 0 1.69.7 2.84.68 1.17-.02 1.91-1.06 2.63-2.11.83-1.21 1.17-2.39 1.19-2.45-.03-.01-2.3-0.89-2.33-3.5ZM14.22 6.32c.6-.73 1.01-1.73.9-2.74-.87.04-1.94.58-2.56 1.31-.55.64-1.04 1.67-.91 2.65.97.08 1.97-.49 2.57-1.22Z" />
    </svg>
  );
}

export function OAuthProviderButtons({
  providers,
  nextPath,
  disabled = false,
  onContinueWithEmail,
  showEmailToggle = false,
  position = "below",
}: {
  providers: ClientAuthProvidersStatus;
  nextPath?: string | null;
  disabled?: boolean;
  onContinueWithEmail?: () => void;
  showEmailToggle?: boolean;
  position?: "above" | "below";
}) {
  const [redirectingProvider, setRedirectingProvider] = useState<
    "google" | "apple" | null
  >(null);

  const hasGoogle = providers.google.configured;
  const hasApple = providers.apple.configured;
  const hasAnySocial = hasGoogle || hasApple;

  // Never render fake social buttons when no OAuth provider is configured on the server
  if (!hasAnySocial) {
    return null;
  }

  function startOAuth(provider: "google" | "apple") {
    if (disabled || redirectingProvider) return;
    setRedirectingProvider(provider);
    const params = new URLSearchParams();
    if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
      params.set("next", nextPath);
    }
    const qs = params.toString();
    const target = `/api/auth/oauth/${provider}/start${qs ? `?${qs}` : ""}`;
    window.location.assign(target);
  }

  return (
    <div className="space-y-3.5" aria-label="Métodos de autenticação externa">
      {position === "below" && (
        <div className="relative flex items-center py-0.5" aria-hidden="true">
          <div className="flex-grow border-t border-[#E6ECE9]" />
          <span className="px-3 text-xs font-medium text-[#7A8680]">
            Ou continue com
          </span>
          <div className="flex-grow border-t border-[#E6ECE9]" />
        </div>
      )}

      <div
        className={
          hasGoogle && hasApple
            ? "grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            : "space-y-2.5"
        }
      >
        {hasGoogle && (
          <button
            type="button"
            disabled={disabled || redirectingProvider !== null}
            aria-busy={redirectingProvider === "google"}
            onClick={() => startOAuth("google")}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl border border-[#E2E8E5] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#050807] shadow-[0_2px_8px_rgba(5,8,7,0.03)] transition-all hover:border-[#C5D0CA] hover:bg-[#F7F9F8] active:scale-[0.988] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
          >
            {redirectingProvider === "google" ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#050807]" aria-hidden="true" />
            ) : (
              <GoogleIcon />
            )}
            <span>
              {redirectingProvider === "google"
                ? "A redirecionar..."
                : "Continuar com Google"}
            </span>
          </button>
        )}

        {hasApple && (
          <button
            type="button"
            disabled={disabled || redirectingProvider !== null}
            aria-busy={redirectingProvider === "apple"}
            onClick={() => startOAuth("apple")}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl border border-[#050807] bg-[#050807] px-4 text-sm font-semibold text-[#FFFFFF] shadow-[0_2px_8px_rgba(5,8,7,0.1)] transition-all hover:bg-[#19201D] active:scale-[0.988] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
          >
            {redirectingProvider === "apple" ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#FFFFFF]" aria-hidden="true" />
            ) : (
              <AppleIcon />
            )}
            <span>
              {redirectingProvider === "apple"
                ? "A redirecionar..."
                : "Iniciar sessão com Apple"}
            </span>
          </button>
        )}
      </div>

      {showEmailToggle && onContinueWithEmail && (
        <button
          type="button"
          disabled={disabled || redirectingProvider !== null}
          onClick={onContinueWithEmail}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[#DCE2DF] bg-[#F5F7F6] px-5 text-sm font-semibold text-[#050807] transition-all hover:bg-[#ECEFED] active:scale-[0.988] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#075B3C]"
        >
          <Mail className="h-4 w-4 text-[#075B3C]" aria-hidden="true" />
          <span>Continuar com email</span>
        </button>
      )}

      {position === "above" && (
        <div className="relative flex items-center py-0.5" aria-hidden="true">
          <div className="flex-grow border-t border-[#E6ECE9]" />
          <span className="px-3 text-xs font-medium text-[#7A8680]">
            Ou continue com e-mail
          </span>
          <div className="flex-grow border-t border-[#E6ECE9]" />
        </div>
      )}
    </div>
  );
}

export function describeOAuthError(
  errorCode: string | null | undefined,
  provider?: string | null
): { title: string; description: string } | null {
  if (!errorCode) return null;
  const providerLabel =
    provider === "google"
      ? "Google"
      : provider === "apple"
        ? "Apple"
        : "o fornecedor externo";

  switch (errorCode) {
    case "cancelled":
      return {
        title: "Autenticação cancelada",
        description: `Cancelaste o início de sessão com ${providerLabel}. Podes tentar novamente ou continuar com e-mail e palavra-passe.`,
      };
    case "provider_not_configured":
      return {
        title: "Fornecedor ainda não configurado",
        description: `A autenticação com ${providerLabel} aguarda credenciais de ambiente neste servidor. Utiliza e-mail e palavra-passe para continuar.`,
      };
    case "invalid_state":
    case "replayed_state":
      return {
        title: "Pedido de autenticação expirado",
        description:
          "Por segurança, a sessão de autenticação externa expirou ou já foi utilizada. Inicia novamente o acesso.",
      };
    case "account_closed":
      return {
        title: "Conta encerrada",
        description:
          "Esta conta WALK encontra-se encerrada e não pode iniciar sessão.",
      };
    case "token_expired":
    case "invalid_signature":
    case "invalid_nonce":
    case "invalid_issuer":
    case "invalid_audience":
    case "invalid_token":
      return {
        title: "Validação de identidade recusada",
        description: `Não foi possível validar criptograficamente a resposta de ${providerLabel}. Tenta iniciar sessão novamente.`,
      };
    default:
      return {
        title: "Falha na autenticação externa",
        description: `Não foi possível concluir o início de sessão com ${providerLabel}. Tenta novamente ou entra com e-mail e palavra-passe.`,
      };
  }
}
