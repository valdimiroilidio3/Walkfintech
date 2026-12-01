import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HoldToSendButton } from "@/components/app/transfers/HoldToSendButton";

describe("WALK Fintech — HoldToSendButton", () => {
  it("renderiza o botão Hold to Send com texto e acessibilidade", () => {
    const html = renderToStaticMarkup(
      <HoldToSendButton disabled={false} loading={false} onComplete={vi.fn()} />
    );
    expect(html).toContain('data-testid="hold-to-send-button"');
    expect(html).toContain("Manter premido para enviar");
    expect(html).toContain('aria-valuenow="0"');
  });

  it("respeita estado desativado e estado de carregamento", () => {
    const loadingHtml = renderToStaticMarkup(
      <HoldToSendButton disabled={false} loading={true} onComplete={vi.fn()} />
    );
    expect(loadingHtml).toContain("A enviar...");
    expect(loadingHtml).toContain("disabled");
  });
});
