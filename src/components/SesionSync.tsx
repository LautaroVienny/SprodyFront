"use client";

import { useEffect } from "react";
import { escucharSesionEntrePestanas, verificarSesion } from "@/lib/sesion";

/** Confirma la sesión al abrir la pestaña y la sincroniza con las demás pestañas. */
export default function SesionSync() {
  useEffect(() => {
    void verificarSesion();
    return escucharSesionEntrePestanas();
  }, []);
  return null;
}
