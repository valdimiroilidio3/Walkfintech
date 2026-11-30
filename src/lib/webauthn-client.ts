"use client";

function toBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  const binary = atob(normalized + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Checks whether the current browser/device genuinely supports a platform
 * user-verifying WebAuthn authenticator (Face ID, Touch ID, Windows Hello, etc.).
 * Never returns true on unsupported platforms or insecure contexts.
 */
export async function isPlatformBiometricSupported(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!window.isSecureContext) return false;
  if (typeof window.PublicKeyCredential === "undefined") return false;
  if (
    typeof window.PublicKeyCredential
      .isUserVerifyingPlatformAuthenticatorAvailable !== "function"
  ) {
    return false;
  }
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerPlatformBiometricCredential(
  label = "Biometria deste dispositivo"
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supported = await isPlatformBiometricSupported();
  if (!supported) {
    return {
      ok: false,
      error: "Este dispositivo ou navegador não suporta autenticação biométrica WebAuthn.",
    };
  }

  try {
    const chRes = await fetch("/api/auth/webauthn?action=challenge", {
      credentials: "include",
      cache: "no-store",
    });
    if (!chRes.ok) {
      const errData = (await chRes.json().catch(() => null)) as { error?: string } | null;
      return {
        ok: false,
        error: errData?.error || "Não foi possível iniciar o registo biométrico.",
      };
    }

    const chData = (await chRes.json()) as {
      challenge: string;
      user: { id: string; email: string; fullName: string };
    };

    const userIdBytes = new TextEncoder().encode(chData.user.id);
    const challengeBytes = fromBase64Url(chData.challenge);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: challengeBytes.buffer as ArrayBuffer,
        rp: {
          name: "WALK Fintech",
          id: window.location.hostname,
        },
        user: {
          id: userIdBytes.buffer as ArrayBuffer,
          name: chData.user.email,
          displayName: chData.user.fullName,
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 }, // ES256 (ECDSA P-256)
          { type: "public-key", alg: -257 }, // RS256 fallback
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "preferred",
        },
        timeout: 60_000,
        attestation: "none",
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { ok: false, error: "Registo biométrico cancelado." };
    }

    const attResponse = credential.response as AuthenticatorAttestationResponse;
    if (typeof attResponse.getPublicKey !== "function") {
      return {
        ok: false,
        error:
          "Este navegador não expõe a chave pública SPKI necessária para verificação segura no servidor.",
      };
    }
    const spkiBuf = attResponse.getPublicKey();
    if (!spkiBuf) {
      return {
        ok: false,
        error: "Não foi possível obter a chave pública do autenticador.",
      };
    }

    const saveRes = await fetch("/api/auth/webauthn", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        challenge: chData.challenge,
        credentialId: toBase64Url(credential.rawId),
        publicKeyB64: toBase64Url(spkiBuf),
        label,
      }),
    });

    if (!saveRes.ok) {
      const errData = (await saveRes.json().catch(() => null)) as { error?: string } | null;
      return {
        ok: false,
        error: errData?.error || "Erro ao guardar credencial biométrica.",
      };
    }

    return { ok: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === "NotAllowedError") {
      return {
        ok: false,
        error: "Autorização biométrica cancelada ou recusada no dispositivo.",
      };
    }
    return {
      ok: false,
      error: "Não foi possível concluir o registo biométrico.",
    };
  }
}

export async function authenticateWithPlatformBiometrics(
  inIframe = false
): Promise<
  | {
      ok: true;
      user: { onboardingCompleted?: boolean };
      fallbackSessionToken?: string;
    }
  | { ok: false; error: string }
> {
  const supported = await isPlatformBiometricSupported();
  if (!supported) {
    return {
      ok: false,
      error: "Autenticação biométrica indisponível neste dispositivo.",
    };
  }

  try {
    const chRes = await fetch("/api/auth/webauthn/authenticate", {
      credentials: "include",
      cache: "no-store",
    });
    if (!chRes.ok) {
      const errData = (await chRes.json().catch(() => null)) as { error?: string } | null;
      return {
        ok: false,
        error: errData?.error || "Autenticação biométrica indisponível nesta conta.",
      };
    }

    const chData = (await chRes.json()) as {
      challenge: string;
      allowCredentialIds: string[];
    };

    const challengeBytes = fromBase64Url(chData.challenge);
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: challengeBytes.buffer as ArrayBuffer,
        rpId: window.location.hostname,
        allowCredentials: chData.allowCredentialIds.map((id) => ({
          type: "public-key",
          id: fromBase64Url(id).buffer as ArrayBuffer,
        })),
        userVerification: "required",
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { ok: false, error: "Verificação biométrica cancelada." };
    }

    const assertionResponse = assertion.response as AuthenticatorAssertionResponse;
    const verifyRes = await fetch("/api/auth/webauthn/authenticate", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        credentialId: toBase64Url(assertion.rawId),
        clientDataJSON: toBase64Url(assertionResponse.clientDataJSON),
        authenticatorData: toBase64Url(assertionResponse.authenticatorData),
        signature: toBase64Url(assertionResponse.signature),
        iframeFallback: inIframe,
      }),
    });

    const data = (await verifyRes.json().catch(() => null)) as {
      error?: string;
      user?: { onboardingCompleted?: boolean };
      fallbackSessionToken?: string;
    } | null;

    if (!verifyRes.ok || !data?.user) {
      return {
        ok: false,
        error:
          data?.error ||
          "Validação biométrica recusada. Utiliza o teu PIN ou palavra-passe.",
      };
    }

    return {
      ok: true,
      user: data.user,
      fallbackSessionToken: data.fallbackSessionToken,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "NotAllowedError") {
      return {
        ok: false,
        error: "Autenticação biométrica cancelada. Introduz o teu PIN de 4 dígitos.",
      };
    }
    return {
      ok: false,
      error: "Não foi possível validar a biometria neste momento.",
    };
  }
}
