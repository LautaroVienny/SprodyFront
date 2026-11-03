import type { Metadata } from "next";
import RecuperarContrasenaForm from "@/components/RecuperarContrasenaForm";

export const metadata: Metadata = {
  title: "Recuperar contraseña · Sprody",
  description: "Pedí un link para cambiar tu contraseña de Sprody.",
};

export default function RecuperarContrasenaPage() {
  return <RecuperarContrasenaForm />;
}