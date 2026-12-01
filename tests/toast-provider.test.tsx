import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../src/components/ui/ToastProvider";

describe("Global ToastProvider", () => {
  it("renders accessible aria-live toast region anchored for mobile and desktop", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <div>App Content</div>
      </ToastProvider>
    );
    expect(html).toContain('data-testid="walk-toast-region"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("bottom-20");
    expect(html).toContain("sm:bottom-6 sm:right-6");
  });
});
