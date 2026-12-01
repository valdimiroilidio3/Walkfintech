export interface WalkMobileApiConfig {
  baseUrl: string;
  getToken: () => Promise<string | null>;
}

export interface MobileAccountSummary {
  id: string;
  currency: "EUR" | "USD" | "GBP" | "MZN";
  availableMinor: number;
  accountNumber: string;
}

export interface MobileTransferPayload {
  kind: "beneficiary" | "own_account";
  sourceAccountId: string;
  targetAccountId?: string;
  beneficiaryId?: string;
  amountMinor: number;
  note?: string;
  idempotencyKey: string;
}

export function createWalkMobileClient(config: WalkMobileApiConfig) {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await config.getToken();
    const headers = new Headers(init.headers);
    headers.set("Content-Type", "application/json");
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const res = await fetch(`${config.baseUrl}${path}`, {
      ...init,
      headers,
    });

    if (res.status === 401) {
      throw new Error("SESSION_EXPIRED");
    }

    const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
    if (!res.ok) {
      throw new Error(data.error || `HTTP_${res.status}`);
    }
    return data;
  }

  return {
    getDashboard: () => request<{ accounts: MobileAccountSummary[] }>("/api/dashboard"),
    submitTransfer: (payload: MobileTransferPayload) =>
      request("/api/transfers", {
        method: "POST",
        headers: {
          "Idempotency-Key": payload.idempotencyKey,
        },
        body: JSON.stringify(payload),
      }),
    logout: () => request("/api/auth/logout", { method: "POST" }),
  };
}
