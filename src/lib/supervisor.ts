// src/lib/supervisor.ts
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSesion } from "@/lib/sesion";
import { type Supervisor } from "@/data/supervisores";
import { TORNEOS, type Torneo } from "@/data/torneos";

export type AccesoSupervisor =
  | { estado: "cargando" }
  | { estado: "denegado" }
  | { estado: "ok"; supervisor: Supervisor };

/** 
 * Valida el acceso al panel de supervisores. 
 * Si el usuario no tiene rol "supervisor", lo redirige a /login.
 */
export function useAccesoSupervisor(): AccesoSupervisor {
  const router = useRouter();
  const sesion = useSesion();

  const esSupervisor = sesion?.rol === "supervisor";
  const denegado = sesion !== undefined && !esSupervisor;

  useEffect(() => {
    if (denegado) {
      router.replace("/login");
    }
  }, [denegado, router]);

  if (sesion === undefined) return { estado: "cargando" };
  if (!esSupervisor) return { estado: "denegado" };

  const supervisor: Supervisor = {
    id: sesion.supervisorId || "supervisor-id",
    nombre: sesion.usuario,
    email: "",
    torneosIds: [],
  };

  return { estado: "ok", supervisor };
}

/** Torneos que tiene a cargo el supervisor */
export function torneosDeSupervisor(supervisor: Supervisor): Torneo[] {
  // En torneos reales, si no tiene torneosIds específicos asociados en memoria,
  // mostramos los torneos activos para que pueda supervisar
  if (supervisor.torneosIds.length === 0) {
    return TORNEOS.filter((t) => t.estado !== "Finalizado");
  }
  return TORNEOS.filter((t) => supervisor.torneosIds.includes(t.id));
}