export interface EmailSendResult {
  delivered: boolean;
  provider: "resend" | "unconfigured";
  messageId?: string;
}

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return (
    trimmed.startsWith("re_your_") ||
    trimmed.includes("replace-with") ||
    trimmed.includes("YOUR_") ||
    trimmed === "changeme"
  );
}

export function isTransactionalEmailConfigured(): boolean {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  return !isPlaceholder(apiKey) && !isPlaceholder(from);
}

export function getPublicAppBaseUrl(fallbackOrigin?: string): string {
  const configured =
    process.env.WALK_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  if (fallbackOrigin && /^https?:\/\//i.test(fallbackOrigin)) {
    return fallbackOrigin.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/+$/, "")}`;
  }
  return "http://localhost:3000";
}

async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  fetchImpl?: typeof fetch;
}): Promise<EmailSendResult> {
  if (!isTransactionalEmailConfigured()) {
    return { delivered: false, provider: "unconfigured" };
  }

  const apiKey = process.env.RESEND_API_KEY!.trim();
  const from = process.env.EMAIL_FROM!.trim();
  const fetchImpl = params.fetchImpl ?? fetch;

  try {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });

    if (!res.ok) {
      return { delivered: false, provider: "resend" };
    }

    const data = (await res.json()) as { id?: string };
    return {
      delivered: true,
      provider: "resend",
      messageId: data.id,
    };
  } catch {
    return { delivered: false, provider: "resend" };
  }
}

export async function sendEmailVerificationMessage(params: {
  to: string;
  fullName: string;
  rawToken: string;
  origin?: string;
  fetchImpl?: typeof fetch;
}): Promise<EmailSendResult> {
  const baseUrl = getPublicAppBaseUrl(params.origin);
  const verifyUrl = `${baseUrl}/verificar-email?token=${encodeURIComponent(params.rawToken)}`;
  const safeName = params.fullName.replace(/[<>]/g, "");

  return sendTransactionalEmail({
    to: params.to,
    subject: "Confirma o teu email na WALK",
    text: `Olá ${safeName},\n\nConfirma o teu endereço de email na WALK abrindo este link (válido durante 24 horas):\n${verifyUrl}\n\nSe não criaste uma conta na WALK, podes ignorar esta mensagem com segurança.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#0F0F0F; color:#FFFFFF; padding:32px;">
        <div style="max-width:520px; margin:0 auto; background:#07130F; border:1px solid rgba(255,255,255,0.12); border-radius:20px; padding:28px;">
          <p style="font-size:12px; letter-spacing:0.14em; text-transform:uppercase; color:#21F58A; margin:0 0 12px;">WALK FINTECH</p>
          <h1 style="font-size:22px; margin:0 0 12px; color:#FFFFFF;">Confirma o teu endereço de email</h1>
          <p style="font-size:15px; line-height:1.6; color:rgba(255,255,255,0.78); margin:0 0 22px;">
            Olá ${safeName}, clica no botão abaixo para validar o teu email e proteger a tua conta WALK. O link é de utilização única e expira em 24 horas.
          </p>
          <a href="${verifyUrl}" style="display:inline-block; background:#008542; color:#FFFFFF; text-decoration:none; font-weight:600; padding:12px 22px; border-radius:12px;">
            Confirmar email
          </a>
          <p style="font-size:12px; line-height:1.6; color:rgba(255,255,255,0.52); margin:24px 0 0;">
            Se não criaste uma conta na WALK, ignora esta mensagem.
          </p>
        </div>
      </div>
    `,
    fetchImpl: params.fetchImpl,
  });
}

export async function sendEmailOtpMessage(params: {
  to: string;
  fullName: string;
  otpCode: string;
  fetchImpl?: typeof fetch;
}): Promise<EmailSendResult> {
  const safeName = params.fullName.replace(/[<>]/g, "");

  return sendTransactionalEmail({
    to: params.to,
    subject: "O teu código de confirmação WALK",
    text: `Olá ${safeName},\n\nO teu código de verificação WALK de 6 dígitos é: ${params.otpCode}\n\nEste código é de utilização única e expira em 10 minutos. Nunca partilhes este código com ninguém.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#080B0A; color:#FFFFFF; padding:32px;">
        <div style="max-width:520px; margin:0 auto; background:#111713; border:1px solid rgba(255,255,255,0.12); border-radius:20px; padding:28px;">
          <p style="font-size:12px; letter-spacing:0.14em; text-transform:uppercase; color:#21F58A; margin:0 0 12px;">WALK FINTECH</p>
          <h1 style="font-size:22px; margin:0 0 12px; color:#FFFFFF;">Confirma o teu email</h1>
          <p style="font-size:15px; line-height:1.6; color:#A7B0AA; margin:0 0 22px;">
            Olá ${safeName}, introduz o código abaixo na WALK para confirmar o teu endereço de e-mail. O código é válido durante 10 minutos.
          </p>
          <div style="background:#003328; border:1px solid rgba(33,245,138,0.35); border-radius:14px; padding:18px; text-align:center; letter-spacing:0.35em; font-size:28px; font-weight:700; color:#FFFFFF;">
            ${params.otpCode}
          </div>
          <p style="font-size:12px; line-height:1.6; color:#A7B0AA; margin:24px 0 0;">
            Por segurança, nunca partilhes este código. Se não pediste esta verificação, ignora esta mensagem.
          </p>
        </div>
      </div>
    `,
    fetchImpl: params.fetchImpl,
  });
}

export async function sendPasswordResetMessage(params: {
  to: string;
  fullName: string;
  rawToken: string;
  origin?: string;
  fetchImpl?: typeof fetch;
}): Promise<EmailSendResult> {
  const baseUrl = getPublicAppBaseUrl(params.origin);
  const resetUrl = `${baseUrl}/recuperar-password?token=${encodeURIComponent(params.rawToken)}`;
  const safeName = params.fullName.replace(/[<>]/g, "");

  return sendTransactionalEmail({
    to: params.to,
    subject: "Recuperação de palavra-passe — WALK",
    text: `Olá ${safeName},\n\nRecebemos um pedido para redefinir a palavra-passe da tua conta WALK.\nAbre este link de utilização única (válido durante 30 minutos):\n${resetUrl}\n\nSe não fizeste este pedido, ignora este email — a tua conta permanece protegida.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#0F0F0F; color:#FFFFFF; padding:32px;">
        <div style="max-width:520px; margin:0 auto; background:#07130F; border:1px solid rgba(255,255,255,0.12); border-radius:20px; padding:28px;">
          <p style="font-size:12px; letter-spacing:0.14em; text-transform:uppercase; color:#21F58A; margin:0 0 12px;">WALK FINTECH</p>
          <h1 style="font-size:22px; margin:0 0 12px; color:#FFFFFF;">Redefinir palavra-passe</h1>
          <p style="font-size:15px; line-height:1.6; color:rgba(255,255,255,0.78); margin:0 0 22px;">
            Olá ${safeName}, utiliza o botão abaixo para definir uma nova palavra-passe na tua conta WALK. O link é de utilização única e expira em 30 minutos.
          </p>
          <a href="${resetUrl}" style="display:inline-block; background:#008542; color:#FFFFFF; text-decoration:none; font-weight:600; padding:12px 22px; border-radius:12px;">
            Definir nova palavra-passe
          </a>
          <p style="font-size:12px; line-height:1.6; color:rgba(255,255,255,0.52); margin:24px 0 0;">
            Se não solicitaste esta alteração, ignora este email.
          </p>
        </div>
      </div>
    `,
    fetchImpl: params.fetchImpl,
  });
}
