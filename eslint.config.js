import tseslint from "typescript-eslint";

export default [
  { ignores: ["dist/**", ".vercel/**", "src/routeTree.gen.ts"] },
  ...tseslint.configs.recommended,
];
