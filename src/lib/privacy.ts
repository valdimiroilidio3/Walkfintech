import type { UserProfile } from "./types";

export interface TechnicalDiagnosticEvent {
  name: string;
  area: string;
  timestamp: string;
  meta?: Record<string, string | number | boolean>;
}

const MAX_DIAGNOSTIC_BUFFER = 50;
const diagnosticBuffer: TechnicalDiagnosticEvent[] = [];

/**
 * Technical analytics / diagnostics MUST strictly check `analyticsConsent`
 * and NEVER read or conflate `marketingConsent`.
 */
export function canCollectTechnicalAnalytics(
  user: Pick<UserProfile, "analyticsConsent"> | null | undefined
): boolean {
  return Boolean(user?.analyticsConsent === true);
}

/**
 * Marketing / product communications MUST strictly check `marketingConsent`
 * and NEVER read or conflate `analyticsConsent`.
 */
export function canSendMarketingCommunications(
  user: Pick<UserProfile, "marketingConsent"> | null | undefined
): boolean {
  return Boolean(user?.marketingConsent === true);
}

/**
 * Records a local technical diagnostic event ONLY when the user explicitly
 * consented to technical analytics (`analyticsConsent === true`).
 * No third-party tracking SDKs or external beacons are invoked.
 */
export function recordTechnicalDiagnostic(
  user: Pick<UserProfile, "analyticsConsent"> | null | undefined,
  name: string,
  area: string,
  meta?: Record<string, string | number | boolean>
): boolean {
  if (!canCollectTechnicalAnalytics(user)) {
    return false;
  }

  diagnosticBuffer.push({
    name,
    area,
    timestamp: new Date().toISOString(),
    meta,
  });

  if (diagnosticBuffer.length > MAX_DIAGNOSTIC_BUFFER) {
    diagnosticBuffer.shift();
  }

  return true;
}

export function getRecordedTechnicalDiagnostics(): readonly TechnicalDiagnosticEvent[] {
  return diagnosticBuffer;
}

export function clearTechnicalDiagnostics(): void {
  diagnosticBuffer.length = 0;
}
