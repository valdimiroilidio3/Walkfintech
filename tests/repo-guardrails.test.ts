import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("Repository guardrails against repeating agent mistakes", () => {
  it("guards server-side auth/store lookups in /entrar, /registar, and AppLayout with try/catch", () => {
    const guardedFiles = [
      "src/app/(auth)/entrar/page.tsx",
      "src/app/(auth)/registar/page.tsx",
      "src/app/app/layout.tsx",
    ];

    for (const file of guardedFiles) {
      const content = readRepoFile(file);
      expect(content, `${file} must guard server lookups with try/catch`).toContain("try {");
      expect(content, `${file} must catch server lookup errors`).toContain("catch");
    }
  });

  it("keeps single-click Demo Mode entry on LoginScreen without restoring the 4-person switcher", () => {
    const loginScreen = readRepoFile("src/components/auth/LoginScreen.tsx");
    expect(loginScreen).toContain("Entrar no App (Modo Demo)");
    expect(loginScreen).not.toContain("Selecionar conta demo");
  });
});
