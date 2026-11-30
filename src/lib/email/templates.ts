export interface WalkEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

const WALK_EMAIL_PALETTE = {
  white: "#FFFFFF",
  green: "#008542",
  forest: "#003328",
  black: "#0F0F0F",
  muted: "#4B5550",
  surface: "#F5F7F6",
  border: "#E2E8E5",
  accentTint: "#ECF8F1",
} as const;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeDisplayName(fullName: string): string {
  const cleaned = fullName
    .replace(/[\r\n\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return cleaned || "Cliente WALK";
}

function assertSafeHttpUrl(url: string): string {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("URL de e-mail inválida.");
  }
  return parsed.toString();
}

function renderWalkEmailShell(params: {
  preheader: string;
  eyebrow: string;
  title: string;
  bodyHtml: string;
  cta?: { label: string; href: string };
  fallbackUrl?: string;
  footerNote: string;
}): string {
  const safePreheader = escapeHtml(params.preheader);
  const safeEyebrow = escapeHtml(params.eyebrow);
  const safeTitle = escapeHtml(params.title);
  const safeFooterNote = escapeHtml(params.footerNote);

  const ctaSection = params.cta
    ? `
      <tr>
        <td style="padding: 8px 0 24px 0;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td align="center" bgcolor="${WALK_EMAIL_PALETTE.green}" style="border-radius: 999px;">
                <a
                  href="${escapeHtml(assertSafeHttpUrl(params.cta.href))}"
                  target="_blank"
                  rel="noopener noreferrer"
                  style="display:inline-block;padding:14px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;font-weight:700;line-height:1.2;color:${WALK_EMAIL_PALETTE.white};text-decoration:none;border-radius:999px;background-color:${WALK_EMAIL_PALETTE.green};"
                >${escapeHtml(params.cta.label)}</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : "";

  const fallbackSection = params.fallbackUrl
    ? `
      <tr>
        <td style="padding: 0 0 20px 0;">
          <p style="margin:0 0 6px 0;font-size:12px;line-height:1.5;color:${WALK_EMAIL_PALETTE.muted};">
            Se o botão não abrir, copia e cola este endereço no navegador:
          </p>
          <p style="margin:0;font-size:12px;line-height:1.5;word-break:break-all;color:${WALK_EMAIL_PALETTE.forest};">
            <a href="${escapeHtml(assertSafeHttpUrl(params.fallbackUrl))}" style="color:${WALK_EMAIL_PALETTE.forest};text-decoration:underline;">${escapeHtml(assertSafeHttpUrl(params.fallbackUrl))}</a>
          </p>
        </td>
      </tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:${WALK_EMAIL_PALETTE.surface};color:${WALK_EMAIL_PALETTE.black};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${safePreheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:${WALK_EMAIL_PALETTE.surface};padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:${WALK_EMAIL_PALETTE.white};border:1px solid ${WALK_EMAIL_PALETTE.border};border-radius:20px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background-color:${WALK_EMAIL_PALETTE.forest};padding:26px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="font-size:20px;font-weight:800;letter-spacing:0.14em;color:${WALK_EMAIL_PALETTE.white};">
                    WALK
                  </td>
                  <td align="right" style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${WALK_EMAIL_PALETTE.white};opacity:0.86;">
                    ${safeEyebrow}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:32px 32px 12px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding:0 0 16px 0;">
                    <h1 style="margin:0;font-size:24px;font-weight:800;line-height:1.25;letter-spacing:-0.02em;color:${WALK_EMAIL_PALETTE.black};">
                      ${safeTitle}
                    </h1>
                  </td>
                </tr>
                <tr>
                  <td style="padding:0 0 20px 0;font-size:15px;line-height:1.65;color:${WALK_EMAIL_PALETTE.black};">
                    ${params.bodyHtml}
                  </td>
                </tr>
                ${ctaSection}
                ${fallbackSection}
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px 28px 32px;border-top:1px solid ${WALK_EMAIL_PALETTE.border};background-color:${WALK_EMAIL_PALETTE.white};">
              <p style="margin:0 0 8px 0;font-size:12px;line-height:1.6;color:${WALK_EMAIL_PALETTE.muted};">
                ${safeFooterNote}
              </p>
              <p style="margin:0;font-size:11px;line-height:1.5;color:${WALK_EMAIL_PALETTE.muted};">
                WALK Fintech · A equipa WALK nunca pede a tua palavra-passe nem códigos de confirmação por telefone ou mensagem.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * 1. Verificação de endereço de e-mail (suporta link de uso único e opcionalmente código OTP de 6 dígitos).
 */
export function buildEmailVerificationTemplate(params: {
  fullName: string;
  verifyUrl: string;
  otpCode?: string | null;
  expiresHours?: number;
}): WalkEmailTemplate {
  const safeName = sanitizeDisplayName(params.fullName);
  const safeUrl = assertSafeHttpUrl(params.verifyUrl);
  const hours = params.expiresHours ?? 24;
  const otp = params.otpCode?.trim() || null;

  const otpHtmlBlock = otp
    ? `
      <div style="margin:20px 0 4px 0;padding:18px 20px;border-radius:14px;background-color:${WALK_EMAIL_PALETTE.accentTint};border:1px solid #B7E4C7;text-align:center;">
        <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:${WALK_EMAIL_PALETTE.forest};">
          Código de confirmação (válido 10 minutos)
        </p>
        <p style="margin:0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:30px;font-weight:800;letter-spacing:0.3em;color:${WALK_EMAIL_PALETTE.black};">
          ${escapeHtml(otp)}
        </p>
      </div>`
    : "";

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">Olá ${escapeHtml(safeName)},</p>
    <p style="margin:0 0 14px 0;">
      Confirma o teu endereço de e-mail para proteger a tua conta WALK e continuar a configuração com segurança.
    </p>
    <p style="margin:0;">
      ${
        otp
          ? `Podes introduzir o código de 6 dígitos abaixo ou clicar no botão de confirmação (link de utilização única válido durante ${hours} horas).`
          : `O link abaixo é de utilização única e expira em ${hours} horas.`
      }
    </p>
    ${otpHtmlBlock}
  `;

  const textParts = [
    `Olá ${safeName},`,
    "",
    "Confirma o teu endereço de e-mail na WALK para proteger a tua conta.",
    ...(otp
      ? [
          "",
          `Código de confirmação de 6 dígitos (válido durante 10 minutos): ${otp}`,
        ]
      : []),
    "",
    `Ou abre este link de utilização única (válido durante ${hours} horas):`,
    safeUrl,
    "",
    "Se não criaste uma conta na WALK, podes ignorar esta mensagem com segurança.",
  ];

  return {
    subject: "Confirma o teu e-mail na WALK",
    html: renderWalkEmailShell({
      preheader: otp
        ? "Confirma o teu e-mail na WALK com o código ou link seguro."
        : "Confirma o teu endereço de e-mail para ativar a tua conta WALK.",
      eyebrow: "Verificação de E-mail",
      title: "Confirma o teu endereço de e-mail",
      bodyHtml,
      cta: { label: "Confirmar e-mail", href: safeUrl },
      fallbackUrl: safeUrl,
      footerNote:
        "Se não criaste uma conta na WALK, ignora este e-mail. Nenhuma alteração será aplicada sem a tua confirmação.",
    }),
    text: textParts.join("\n"),
  };
}

/**
 * 1b. Código OTP de 6 dígitos (reenvio ou alteração de e-mail antes da confirmação).
 */
export function buildEmailOtpTemplate(params: {
  fullName: string;
  otpCode: string;
  expiresMinutes?: number;
}): WalkEmailTemplate {
  const safeName = sanitizeDisplayName(params.fullName);
  const minutes = params.expiresMinutes ?? 10;

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">Olá ${escapeHtml(safeName)},</p>
    <p style="margin:0 0 14px 0;">
      Utiliza o código de 6 dígitos abaixo para confirmar o teu endereço de e-mail na WALK.
    </p>
    <div style="margin:20px 0;padding:20px;border-radius:14px;background-color:${WALK_EMAIL_PALETTE.accentTint};border:1px solid #B7E4C7;text-align:center;">
      <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:${WALK_EMAIL_PALETTE.forest};">
        Código de utilização única
      </p>
      <p style="margin:0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:800;letter-spacing:0.32em;color:${WALK_EMAIL_PALETTE.black};">
        ${escapeHtml(params.otpCode)}
      </p>
    </div>
    <p style="margin:0;font-size:14px;color:${WALK_EMAIL_PALETTE.muted};">
      Este código expira em ${minutes} minutos e fica inválido assim que for utilizado ou substituído.
    </p>
  `;

  return {
    subject: "O teu código de confirmação WALK",
    html: renderWalkEmailShell({
      preheader: `O teu código WALK expira em ${minutes} minutos.`,
      eyebrow: "Código de Segurança",
      title: "Confirma o teu e-mail",
      bodyHtml,
      footerNote:
        "Por segurança, nunca partilhes este código com terceiros. Se não solicitaste esta verificação, ignora esta mensagem.",
    }),
    text: [
      `Olá ${safeName},`,
      "",
      `O teu código de confirmação WALK de 6 dígitos é: ${params.otpCode}`,
      "",
      `Este código é de utilização única e expira em ${minutes} minutos. Nunca o partilhes com ninguém.`,
      "",
      "Se não pediste esta verificação, podes ignorar esta mensagem.",
    ].join("\n"),
  };
}

/**
 * 2. Recuperação de palavra-passe (nunca inclui palavras-passe; link de uso único com expiração).
 */
export function buildPasswordResetTemplate(params: {
  fullName: string;
  resetUrl: string;
  expiresMinutes?: number;
}): WalkEmailTemplate {
  const safeName = sanitizeDisplayName(params.fullName);
  const safeUrl = assertSafeHttpUrl(params.resetUrl);
  const minutes = params.expiresMinutes ?? 30;

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">Olá ${escapeHtml(safeName)},</p>
    <p style="margin:0 0 14px 0;">
      Recebemos um pedido para redefinir a palavra-passe da tua conta WALK.
    </p>
    <p style="margin:0;">
      Utiliza o botão abaixo para escolher uma nova palavra-passe. Por segurança, este link é de utilização única, expira em <strong>${minutes} minutos</strong> e encerra todas as sessões anteriores após a alteração.
    </p>
  `;

  return {
    subject: "Recuperação de palavra-passe — WALK",
    html: renderWalkEmailShell({
      preheader: `Link seguro para redefinir a tua palavra-passe WALK (válido ${minutes} minutos).`,
      eyebrow: "Segurança da Conta",
      title: "Redefinir palavra-passe",
      bodyHtml,
      cta: { label: "Definir nova palavra-passe", href: safeUrl },
      fallbackUrl: safeUrl,
      footerNote:
        "Se não pediste a recuperação da palavra-passe, podes ignorar este e-mail — a tua palavra-passe atual permanece inalterada.",
    }),
    text: [
      `Olá ${safeName},`,
      "",
      "Recebemos um pedido para redefinir a palavra-passe da tua conta WALK.",
      "",
      `Abre este link de utilização única (válido durante ${minutes} minutos):`,
      safeUrl,
      "",
      "Após a redefinição, todas as sessões anteriores serão encerradas por segurança.",
      "Se não fizeste este pedido, ignora este e-mail.",
    ].join("\n"),
  };
}

/**
 * 3. Boas-vindas à WALK (sem saldos, sem dados financeiros sensíveis).
 */
export function buildWelcomeEmailTemplate(params: {
  fullName: string;
  appUrl: string;
}): WalkEmailTemplate {
  const safeName = sanitizeDisplayName(params.fullName);
  const safeUrl = assertSafeHttpUrl(params.appUrl);

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">Olá ${escapeHtml(safeName)},</p>
    <p style="margin:0 0 14px 0;">
      O teu endereço de e-mail foi confirmado com sucesso. Bem-vindo à <strong>WALK</strong>.
    </p>
    <p style="margin:0;">
      Já podes prosseguir com a configuração da tua conta e explorar os controlos de segurança diretamente na plataforma.
    </p>
  `;

  return {
    subject: "Bem-vindo à WALK",
    html: renderWalkEmailShell({
      preheader: "O teu e-mail foi confirmado — bem-vindo à WALK.",
      eyebrow: "Bem-vindo",
      title: "A tua conta WALK está pronta",
      bodyHtml,
      cta: { label: "Aceder à WALK", href: safeUrl },
      fallbackUrl: safeUrl,
      footerNote:
        "Recebeste este e-mail porque confirmaste o endereço associado à tua conta WALK.",
    }),
    text: [
      `Olá ${safeName},`,
      "",
      "O teu endereço de e-mail foi confirmado com sucesso. Bem-vindo à WALK.",
      "",
      `Continua na plataforma através de: ${safeUrl}`,
      "",
      "A equipa WALK",
    ].join("\n"),
  };
}

/**
 * 4. Notificação de alteração de palavra-passe (compatível com reset-password e change-password).
 */
export function buildPasswordChangedTemplate(params: {
  fullName: string;
  recoverUrl: string;
  changedAtIso?: string;
  source: "password_reset" | "password_change";
}): WalkEmailTemplate {
  const safeName = sanitizeDisplayName(params.fullName);
  const safeRecoverUrl = assertSafeHttpUrl(params.recoverUrl);
  const timestamp = params.changedAtIso
    ? new Date(params.changedAtIso).toUTCString()
    : new Date().toUTCString();

  const detail =
    params.source === "password_reset"
      ? "A palavra-passe da tua conta WALK foi redefinida através do fluxo de recuperação e todas as sessões anteriores foram encerradas."
      : "A palavra-passe da tua conta WALK foi alterada nas definições de segurança e as restantes sessões ativas foram encerradas.";

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">Olá ${escapeHtml(safeName)},</p>
    <p style="margin:0 0 14px 0;">${escapeHtml(detail)}</p>
    <div style="margin:16px 0;padding:14px 16px;border-radius:12px;background-color:${WALK_EMAIL_PALETTE.surface};border:1px solid ${WALK_EMAIL_PALETTE.border};font-size:13px;color:${WALK_EMAIL_PALETTE.muted};">
      <strong style="color:${WALK_EMAIL_PALETTE.black};">Data do evento (UTC):</strong> ${escapeHtml(timestamp)}
    </div>
    <p style="margin:0;">
      Se foste tu quem efetuou esta alteração, não precisas de fazer mais nada. Caso não reconheças esta atividade, inicia imediatamente uma nova recuperação de palavra-passe.
    </p>
  `;

  return {
    subject: "A palavra-passe da tua conta WALK foi alterada",
    html: renderWalkEmailShell({
      preheader: "Aviso de segurança: a palavra-passe da tua conta WALK foi alterada.",
      eyebrow: "Alerta de Segurança",
      title: "Palavra-passe alterada",
      bodyHtml,
      cta: { label: "Recuperar acesso agora", href: safeRecoverUrl },
      fallbackUrl: safeRecoverUrl,
      footerNote:
        "Esta é uma notificação automática de segurança enviada sempre que a palavra-passe de uma conta WALK é modificada.",
    }),
    text: [
      `Olá ${safeName},`,
      "",
      detail,
      `Data do evento (UTC): ${timestamp}`,
      "",
      "Se foste tu, não precisas de realizar nenhuma ação.",
      `Se não reconheces esta alteração, recupera imediatamente o acesso em: ${safeRecoverUrl}`,
    ].join("\n"),
  };
}
