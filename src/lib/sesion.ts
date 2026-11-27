import { useMemo, useSyncExternalStore } from "react";
import { apiGetMe, apiLogout } from "@/lib/api";
import type { UsuarioResponse } from "@/lib/types/auth";
import {
  CLAVE_SESION,
  EVENTO_SESION,
  borrarSesionLocal,
  escribirSesionCruda,
  leerSesionCruda,
} from "@/lib/sesion-store";


export type RolSesion = "admin" | "supervisor" | "jugador";

export type Sesion = {
  rol: RolSesion;
  usuario: string;
  /** Solo para el rol supervisor: id del supervisor en data/supervisores.ts. */
  supervisorId?: string;
  /** Id del usuario logueado (sesiones nuevas). */
  usuarioId?: string;
  /** true si es SADMIN: ve y administra todos los torneos. */
  superadmin?: boolean;
};

/** Pantalla a la que se envía a cada rol apenas inicia sesión. */
export function rutaInicial(rol: RolSesion): string {
  if (rol === "supervisor") return "/supervisor";
  if (rol === "jugador") return "/jugador";
  return "/backoffice";
}

export function guardarSesion(sesion: Sesion) {
  escribirSesionCruda(JSON.stringify(sesion));
}

/** Arma la sesión local a partir del usuario que devuelve el back (login, registro o /auth/me). */
export function sesionDesdeUsuario(user: UsuarioResponse): Sesion {
  const roles = user.roles.map((r) => r.toUpperCase());
  const rol: RolSesion = roles.includes("ADMIN") || roles.includes("SADMIN")
    ? "admin"
    : roles.includes("SUPERVISOR")
    ? "supervisor"
    : "jugador";
  return {
    rol,
    usuario: `${user.nombre} ${user.apellido || ""}`.trim(),
    supervisorId: user.id,
    usuarioId: user.id,
    superadmin: roles.includes("SADMIN"),
  };
}

export async function cerrarSesion() {
  try {
    // 1. Avisamos al backend para que revoque la sesión y borre las cookies
    await apiLogout();
  } catch (err) {
    console.error("Error al cerrar sesión en el servidor:", err);
  } finally {
    // 2. Borramos la copia local: las demás pestañas se enteran y van a /login
    borrarSesionLocal();
    // 3. Redirigimos a la pantalla de login
    window.location.href = "/login";
  }
}

// La copia local solo se usa después de confirmarla contra el back en esta pestaña.
let verificada = false;
let verificacion: Promise<void> | null = null;

/** Confirma la sesión con GET /auth/me (que renueva el token si hace falta). */
export function verificarSesion(): Promise<void> {
  if (!verificacion) {
    verificacion = apiGetMe()
      .then((user) => guardarSesion(sesionDesdeUsuario(user)))
      .catch(() => borrarSesionLocal())
      .finally(() => {
        verificada = true;
        window.dispatchEvent(new Event(EVENTO_SESION));
      });
  }
  return verificacion;
}

function suscribirse(avisar: () => void) {
  void verificarSesion();
  window.addEventListener("storage", avisar);
  window.addEventListener(EVENTO_SESION, avisar);
  return () => {
    window.removeEventListener("storage", avisar);
    window.removeEventListener(EVENTO_SESION, avisar);
  };
}

function leerSnapshot(): string | null | undefined {
  return verificada ? leerSesionCruda() : undefined;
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
    leerSnapshot,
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
/**
 * Mantiene la sesión sincronizada entre pestañas: si en otra pestaña se cierra sesión (o venció),
 * esta va a /login; si en otra se inicia sesión mientras esta está en /login, entra también.
 */
export function escucharSesionEntrePestanas(): () => void {
  function alCambiar(e: StorageEvent) {
    if (e.key !== CLAVE_SESION && e.key !== null) return;
    const enLogin = window.location.pathname.startsWith("/login");
    if (!e.newValue && e.oldValue && !enLogin) {
      window.location.href = "/login";
    } else if (e.newValue && !e.oldValue && enLogin) {
      try {
        const sesion: unknown = JSON.parse(e.newValue);
        if (esSesion(sesion)) window.location.href = rutaInicial(sesion.rol);
      } catch {
        // Valor corrupto: se ignora.
      }
    }
  }
  window.addEventListener("storage", alCambiar);
  return () => window.removeEventListener("storage", alCambiar);
}
