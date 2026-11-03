import type { Metadata } from "next";
import RestablecerContrasenaForm from "@/components/RestablecerContrasenaForm";

export const metadata: Metadata = {
  title: "Nueva contraseña · Sprody",
  description: "Elegí una contraseña nueva para tu cuenta de Sprody.",
};

// El token viene en la URL (?token=...) en tiempo de ejecución, así que no se
// puede prerenderizar: se sirve siempre del lado del servidor.
export const instant = false;

export default async function RestablecerContrasenaPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return <RestablecerContrasenaForm token={typeof token === "string" ? token : ""} />;
}