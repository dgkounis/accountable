import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["**/dist/", "frontend/src/api/schema.d.ts"]),
  {
    files: ["frontend/**/*.{ts,tsx}", "e2e/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended, prettier],
    rules: {
      complexity: ["error", 15],
    },
  },
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["frontend/vite.config.ts", "e2e/**/*.ts"],
    languageOptions: { globals: globals.node },
  },
  {
    files: [".claude/hooks/**/*.mjs", "scripts/**/*.mjs"],
    extends: [js.configs.recommended, prettier],
    languageOptions: { globals: globals.node },
    rules: {
      complexity: ["error", 15],
    },
  },
]);
