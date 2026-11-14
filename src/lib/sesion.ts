import { useMemo, useSyncExternalStore } from "react";
import { apiLogout } from "@/lib/api";


export type RolSesion = "admin" | "supervisor" | "jugador";

export type Sesion = {
  rol: RolSesion;
  usuario: string;
  /** Solo para el rol supervisor: id del supervisor en data/supervisores.ts. */
  supervisorId?: string;
};

const CLAVE_SESION = "sprody.sesion";
const EVENTO_SESION = "sprody:sesion-cambio";

/** Pantalla a la que se envía a cada rol apenas inicia sesión. */
export function rutaInicial(rol: RolSesion): string {
  if (rol === "supervisor") return "/supervisor";
  if (rol === "jugador") return "/jugador";
  return "/backoffice";
}

export function guardarSesion(sesion: Sesion) {
  try {
    window.sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  } catch {
    // Si el navegador bloquea el storage, la sesión simplemente no se guarda.
  }
  window.dispatchEvent(new Event(EVENTO_SESION));
}

export async function cerrarSesion() {
  try {
    // 1. Avisamos al backend para que destruya las cookies
    await apiLogout();
  } catch (err) {
    console.error("Error al cerrar sesión en el servidor:", err);
  } finally {
    // 2. Limpiamos la sesión local del navegador
    try {
      window.sessionStorage.removeItem(CLAVE_SESION);
    } catch {
      // Nada para limpiar si el storage no está disponible.
    }
    // 3. Redirigimos a la pantalla de login
    window.location.href = "/login";
  }
}

function suscribirse(avisar: () => void) {
  window.addEventListener("storage", avisar);
  window.addEventListener(EVENTO_SESION, avisar);
  return () => {
    window.removeEventListener("storage", avisar);
    window.removeEventListener(EVENTO_SESION, avisar);
  };
}

function leerSesionCruda(): string | null {
  try {
    return window.sessionStorage.getItem(CLAVE_SESION);
  } catch {
    return null;
  }
}

function esSesion(valor: unknown): valor is Sesion {
  if (typeof valor !== "object" || valor === null) return false;
  const s = valor as Partial<Sesion>;
  return (s.rol === "admin" || s.rol === "supervisor" || s.rol === "jugador") && typeof s.usuario === "string";
}

/**
 * undefined = todavía no se leyó (evita redirigir por error al cargar),
 * null = no hay sesión, Sesion = usuario logueado.
 */
export function useSesion(): Sesion | null | undefined {
  const cruda = useSyncExternalStore<string | null | undefined>(
    suscribirse,
    leerSesionCruda,
    () => undefined
  );

  return useMemo(() => {
    if (cruda === undefined) return undefined;
    if (cruda === null) return null;
    try {
      const parseada: unknown = JSON.parse(cruda);
      return esSesion(parseada) ? parseada : null;
    } catch {
      return null;
    }
  }, [cruda]);
}