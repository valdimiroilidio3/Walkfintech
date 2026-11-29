"use client";

const IFRAME_TOKEN_KEY = "walk_iframe_session_token";

let fetchPatched = false;

export function isEmbeddedInIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getIframeFallbackToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(IFRAME_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setIframeFallbackToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.sessionStorage.setItem(IFRAME_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(IFRAME_TOKEN_KEY);
    }
  } catch {
    // Ignore storage access errors in locked-down sandboxes
  }
}

function isSameOriginApiRequest(input: RequestInfo | URL): boolean {
  if (typeof window === "undefined") return false;
  const rawUrl =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;

  if (rawUrl.startsWith("/api/")) return true;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    return parsed.origin === window.location.origin && parsed.pathname.startsWith("/api/");
  } catch {
    return false;
  }
}

/**
 * Ensures same-origin /api/* calls always include credentials and, ONLY when
 * an embedded preview iframe blocked HttpOnly cookies (e.g. Safari ITP / Brave
 * Shields), attaches the tab-scoped sessionStorage fallback Bearer token.
 */
export function installIframeAuthFetchPatch(): void {
  if (typeof window === "undefined" || fetchPatched) return;
  fetchPatched = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (!isSameOriginApiRequest(input)) {
      return originalFetch(input, init);
    }

    const token = getIframeFallbackToken();
    const nextInit: RequestInit = {
      ...init,
      credentials: init?.credentials ?? "include",
    };

    if (token) {
      const headers = new Headers(
        init?.headers ?? (input instanceof Request ? input.headers : undefined)
      );
      if (!headers.has("Authorization")) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      nextInit.headers = headers;
    }

    return originalFetch(input, nextInit);
  };
}
