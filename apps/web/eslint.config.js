import i18next from "eslint-plugin-i18next";
import tseslint from "typescript-eslint";

/*
 * Only one job for now: every piece of text a person reads comes from src/i18n,
 * so the copy can be reworded in one place and translated. Text that is not UI
 * (mock data, tests, the message files themselves) is left out.
 */
export default tseslint.config(
  { ignores: ["dist/**", "src/i18n/**", "src/mock/**", "**/*.test.{ts,tsx}"] },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { parser: tseslint.parser },
    plugins: { i18next },
    rules: {
      "i18next/no-literal-string": [
        "error",
        {
          mode: "jsx-only",
          // Props such as to="/console" or tone="ink" are code; only these attributes are read by people.
          "jsx-attributes": { include: ["aria-label", "aria-description", "title", "alt", "placeholder", "label"] },
        },
      ],
    },
  },
);
