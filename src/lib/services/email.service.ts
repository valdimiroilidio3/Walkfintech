import {
  buildAuthorizedAppLink,
  getAuthorizedAppUrl,
  isResendConfigured,
  ResendConfigError,
  sendEmailViaResend,
  type EmailDispatchResult,
  type ResendClientLike,
} from "@/lib/email/resend";
import {
  buildEmailOtpTemplate,
  buildEmailVerificationTemplate,
  buildPasswordChangedTemplate,
  buildPasswordResetTemplate,
  buildWelcomeEmailTemplate,
} from "@/lib/email/templates";

export type EmailSendResult = EmailDispatchResult;

export function isTransactionalEmailConfigured(): boolean {
  return isResendConfigured();
}

export function getPublicAppBaseUrl(fallbackOrigin?: string): string {
  return getAuthorizedAppUrl(fallbackOrigin);
}

export async function sendEmailVerificationMessage(params: {
  to: string;
  fullName: string;
  rawToken: string;
  otpCode?: string | null;
  origin?: string;
  idempotencyKey?: string;
  clientOverride?: ResendClientLike;
}): Promise<EmailSendResult> {
  let verifyUrl: string;
  try {
    verifyUrl = buildAuthorizedAppLink(
      "/verificar-email",
      { token: params.rawToken },
      params.origin
    );
  } catch (err) {
    if (err instanceof ResendConfigError) {
      return {
        status: "failed",
        accepted: false,
        delivered: false,
        provider: isResendConfigured() ? "resend" : "unconfigured",
        errorCode: "invalid_app_url",
      };
    }
    throw err;
  }

  const template = buildEmailVerificationTemplate({
    fullName: params.fullName,
    verifyUrl,
    otpCode: params.otpCode,
    expiresHours: 24,
  });

  return sendEmailViaResend({
    to: params.to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: params.idempotencyKey,
    tag: "email_verification",
    clientOverride: params.clientOverride,
  });
}

export async function sendEmailOtpMessage(params: {
  to: string;
  fullName: string;
  otpCode: string;
  idempotencyKey?: string;
  clientOverride?: ResendClientLike;
}): Promise<EmailSendResult> {
  const template = buildEmailOtpTemplate({
    fullName: params.fullName,
    otpCode: params.otpCode,
    expiresMinutes: 10,
  });

  return sendEmailViaResend({
    to: params.to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: params.idempotencyKey,
    tag: "email_otp",
    clientOverride: params.clientOverride,
  });
}

export async function sendPasswordResetMessage(params: {
  to: string;
  fullName: string;
  rawToken: string;
  origin?: string;
  idempotencyKey?: string;
  clientOverride?: ResendClientLike;
}): Promise<EmailSendResult> {
  let resetUrl: string;
  try {
    resetUrl = buildAuthorizedAppLink(
      "/recuperar-password",
      { token: params.rawToken },
      params.origin
    );
  } catch (err) {
    if (err instanceof ResendConfigError) {
      return {
        status: "failed",
        accepted: false,
        delivered: false,
        provider: isResendConfigured() ? "resend" : "unconfigured",
        errorCode: "invalid_app_url",
      };
    }
    throw err;
  }

  const template = buildPasswordResetTemplate({
    fullName: params.fullName,
    resetUrl,
    expiresMinutes: 30,
  });

  return sendEmailViaResend({
    to: params.to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: params.idempotencyKey,
    tag: "password_reset",
    clientOverride: params.clientOverride,
  });
}

export async function sendWelcomeEmailMessage(params: {
  to: string;
  fullName: string;
  origin?: string;
  idempotencyKey?: string;
  clientOverride?: ResendClientLike;
}): Promise<EmailSendResult> {
  let appUrl: string;
  try {
    appUrl = buildAuthorizedAppLink("/onboarding", undefined, params.origin);
  } catch {
    return {
      status: "failed",
      accepted: false,
      delivered: false,
      provider: isResendConfigured() ? "resend" : "unconfigured",
      errorCode: "invalid_app_url",
    };
  }

  const template = buildWelcomeEmailTemplate({
    fullName: params.fullName,
    appUrl,
  });

  return sendEmailViaResend({
    to: params.to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: params.idempotencyKey,
    tag: "welcome",
    clientOverride: params.clientOverride,
  });
}

export async function sendPasswordChangedNotification(params: {
  to: string;
  fullName: string;
  source: "password_reset" | "password_change";
  changedAtIso?: string;
  origin?: string;
  idempotencyKey?: string;
  clientOverride?: ResendClientLike;
}): Promise<EmailSendResult> {
  let recoverUrl: string;
  try {
    recoverUrl = buildAuthorizedAppLink(
      "/recuperar-password",
      undefined,
      params.origin
    );
  } catch {
    return {
      status: "failed",
      accepted: false,
      delivered: false,
      provider: isResendConfigured() ? "resend" : "unconfigured",
      errorCode: "invalid_app_url",
    };
  }

  const template = buildPasswordChangedTemplate({
    fullName: params.fullName,
    recoverUrl,
    changedAtIso: params.changedAtIso,
    source: params.source,
  });

  return sendEmailViaResend({
    to: params.to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: params.idempotencyKey,
    tag: "password_changed",
    clientOverride: params.clientOverride,
  });
}
