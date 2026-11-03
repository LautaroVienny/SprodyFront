import type { Metadata } from "next";
import VerificarCodigoForm from "@/components/VerificarCodigoForm";

export const metadata: Metadata = {
  title: "Verificar código · Sprody",
  description: "Ingresá el código que te enviamos por correo para cambiar tu contraseña.",
};

export default function VerificarCodigoPage() {
  return <VerificarCodigoForm />;
}