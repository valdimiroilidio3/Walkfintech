import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

describe("WALK Fintech — Phase 2: Product Architecture & App Separation", () => {
  it("keeps public website (/) separated from authenticated AppShell & AppContext", () => {
    const publicHome = readRepoFile("src/app/(public)/page.tsx");
    expect(publicHome).not.toContain("AppShell");
    expect(publicHome).not.toContain("AppContext");
  });

  it("enforces server-side authentication on /app/* layout with /entrar redirect", () => {
    const appLayout = readRepoFile("src/app/app/layout.tsx");
    expect(appLayout).toContain("getAuthenticatedContext");
    expect(appLayout).toContain('redirect("/entrar?expired=1")');
    expect(appLayout).toContain("AppShell");
  });

  it("includes /app/mensagens in AppShell navigation", () => {
    const navigation = readRepoFile("src/lib/app-navigation.ts");
    const appShell = readRepoFile("src/components/app/AppShell.tsx");
    expect(navigation).toContain('href: "/app/mensagens"');
    expect(appShell).toContain("@/lib/app-navigation");
  });

  it("provides canonical redirects for /app/enviar, /app/contactos, and /app/analise", () => {
    expect(readRepoFile("src/app/app/enviar/page.tsx")).toContain(
      'redirect("/app/transferencias")'
    );
    expect(readRepoFile("src/app/app/contactos/page.tsx")).toContain(
      'redirect("/app/beneficiarios")'
    );
    expect(readRepoFile("src/app/app/analise/page.tsx")).toContain(
      'redirect("/app/estatisticas")'
    );
  });
});
