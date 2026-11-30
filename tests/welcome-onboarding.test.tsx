import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

const getAuthenticatedContextMock = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
}));

vi.mock("@/lib/services/auth.service", () => ({
  getAuthenticatedContext: () => getAuthenticatedContextMock(),
}));

import BoasVindasPage from "@/app/(welcome)/boas-vindas/page";

describe("/boas-vindas server page redirect preservation", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    getAuthenticatedContextMock.mockReset();
  });

  it("renders WelcomeScreen when unauthenticated", async () => {
    getAuthenticatedContextMock.mockResolvedValue(null);

    const element = await BoasVindasPage();
    const html = renderToStaticMarkup(element);

    expect(redirectMock).not.toHaveBeenCalled();
    expect(html).toContain("O teu dinheiro. O teu mundo.");
    expect(html).toContain("Dinheiro sem fronteiras");
    expect(html).toContain("/images/onboarding/stage-1-globe.webp");
  });

  it("redirects authenticated users with onboardingCompleted=true to /app", async () => {
    getAuthenticatedContextMock.mockResolvedValue({
      user: { id: "u1", onboardingCompleted: true },
    });

    await expect(BoasVindasPage()).rejects.toThrow("NEXT_REDIRECT:/app");
    expect(redirectMock).toHaveBeenCalledWith("/app");
  });

  it("redirects authenticated users with onboardingCompleted=false to /onboarding", async () => {
    getAuthenticatedContextMock.mockResolvedValue({
      user: { id: "u2", onboardingCompleted: false },
    });

    await expect(BoasVindasPage()).rejects.toThrow("NEXT_REDIRECT:/onboarding");
    expect(redirectMock).toHaveBeenCalledWith("/onboarding");
  });
});
