import type { Metadata } from "next";
import LoginForm from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Ingresar · Sprody",
  description: "Iniciá sesión o registrate en Sprody para pronosticar en tus torneos.",
};

export default function LoginPage() {
  return (
    <main className="login-page">
      <LoginForm />
    </main>
  );
}
