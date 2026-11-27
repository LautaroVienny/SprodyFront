import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Feedback al usuario: siempre con useToast / useConfirm / <MensajeError>
  // (src/components/feedback/FeedbackProvider.tsx), nunca con los diálogos nativos del navegador.
  {
    rules: {
      "no-alert": "error",
      "no-restricted-globals": [
        "error",
        { name: "alert", message: "Usá useToast() o <MensajeError> (components/feedback)." },
        { name: "confirm", message: "Usá useConfirm() (components/feedback)." },
        { name: "prompt", message: "Usá un modal con formulario." },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
