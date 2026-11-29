import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["dist/**", "node_modules/**", "coverage/**", "test-results/**", "playwright-report/**"],
  },
  {
    files: ["src/**/*.{ts,tsx}", "tests/**/*.ts", "e2e/**/*.ts", "playwright.config.ts", "vite.config.ts", "vitest.config.mts"],
    extends: [tseslint.configs.recommended],
    languageOptions: { parserOptions: { ecmaVersion: "latest", sourceType: "module" } },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    rules: { "no-unused-vars": "error", "no-undef": "error" },
  },
);
