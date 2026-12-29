import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  globalIgnores([".next/**", "node_modules/**", ".data/**", "coverage/**", "next-env.d.ts"]),
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "no-restricted-imports": [
        "warn",
        {
          patterns: [
            {
              group: ["@/lib/db/postgres", "@/lib/services/*-pg.service"],
              message:
                "Supabase/PostgreSQL is disabled (PR #135). Use the local/demo store services in src/lib/services/ instead.",
            },
          ],
        },
      ],
    },
  },
]);
