import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

const getAuthenticatedContextMock = vi.fn();
const cookiesGetMock = vi.fn();
const getServerQuickAccessContextMock = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => cookiesGetMock(name),
  }),
}));

vi.mock("@/lib/services/auth.service", () => ({
  getAuthenticatedContext: () => getAuthenticatedContextMock(),
}));

vi.mock("@/lib/services/pin.service", () => ({
  getServerQuickAccessContext: () => getServerQuickAccessContextMock(),
}));

import BoasVindasPage from "@/app/(welcome)/boas-vindas/page";

describe("/boas-vindas server page redirect & repeat-visit handling", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    getAuthenticatedContextMock.mockReset();
    cookiesGetMock.mockReset();
    getServerQuickAccessContextMock.mockReset();
  });

  it("renders WelcomeScreen on first unauthenticated visit", async () => {
    getAuthenticatedContextMock.mockResolvedValue(null);
    cookiesGetMock.mockReturnValue(undefined);

    const element = await BoasVindasPage({ searchParams: Promise.resolve({}) });
    const html = renderToStaticMarkup(element);

    expect(redirectMock).not.toHaveBeenCalled();
    expect(html).toContain("A sua carteira digital, mais ");
    expect(html).toContain("inteligente.");
    expect(html).toContain(
      "Pague, transfira, receba e controle o seu dinheiro num só lugar."
    );
    expect(html).toContain("Começar");
    expect(html).toContain("Já tenho uma conta");
  });

  it("does not re-show onboarding after completion unless user explicitly chooses replay=1", async () => {
    getAuthenticatedContextMock.mockResolvedValue(null);
    cookiesGetMock.mockReturnValue({ value: "1" });
    getServerQuickAccessContextMock.mockResolvedValue(null);

    await expect(
      BoasVindasPage({ searchParams: Promise.resolve({}) })
    ).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(redirectMock).toHaveBeenCalledWith("/entrar");

    redirectMock.mockClear();
    getServerQuickAccessContextMock.mockResolvedValue({
      firstName: "Daniel",
      maskedEmail: "da***@walk.demo",
    });

    await expect(
      BoasVindasPage({ searchParams: Promise.resolve({}) })
    ).rejects.toThrow("NEXT_REDIRECT:/pin");
    expect(redirectMock).toHaveBeenCalledWith("/pin");

    // User explicitly replays onboarding via ?replay=1
    redirectMock.mockClear();
    const element = await BoasVindasPage({
      searchParams: Promise.resolve({ replay: "1" }),
    });
    const html = renderToStaticMarkup(element);
    expect(redirectMock).not.toHaveBeenCalled();
    expect(html).toContain("A sua carteira digital, mais ");
  });

  it("redirects authenticated users with onboardingCompleted=true to /app", async () => {
    getAuthenticatedContextMock.mockResolvedValue({
      user: { id: "u1", onboardingCompleted: true },
    });

    await expect(
      BoasVindasPage({ searchParams: Promise.resolve({}) })
    ).rejects.toThrow("NEXT_REDIRECT:/app");
    expect(redirectMock).toHaveBeenCalledWith("/app");
  });

  it("redirects authenticated users with onboardingCompleted=false to /onboarding", async () => {
    getAuthenticatedContextMock.mockResolvedValue({
      user: { id: "u2", onboardingCompleted: false },
    });

    await expect(
      BoasVindasPage({ searchParams: Promise.resolve({}) })
    ).rejects.toThrow("NEXT_REDIRECT:/onboarding");
    expect(redirectMock).toHaveBeenCalledWith("/onboarding");
  });
});
