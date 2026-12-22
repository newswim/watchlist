import type { Configuration } from "lint-staged";

export default {
  "*.{js,mjs,cjs,ts,tsx,jsx}": ["oxfmt --check", "oxlint --deny-warnings"],
  "*.{css,json,md,yml,yaml}": "oxfmt --check --no-error-on-unmatched-pattern",
} satisfies Configuration;
