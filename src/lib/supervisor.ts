import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSesion } from "@/lib/sesion";
import { SUPERVISORES, type Supervisor } from "@/data/supervisores";
import { TORNEOS, type Torneo } from "@/data/torneos";

export type AccesoSupervisor =
  | { estado: "cargando" }
  | { estado: "denegado" }
  | { estado: "ok"; supervisor: Supervisor };

/** Si no hay sesión de supervisor válida, manda a /login. (La protección real la tiene que hacer el backend.) */
export function useAccesoSupervisor(): AccesoSupervisor {
  const router = useRouter();
  const sesion = useSesion();

  const supervisor =
    sesion?.rol === "supervisor" ? SUPERVISORES.find((s) => s.id === sesion.supervisorId) : undefined;
  const denegado = sesion !== undefined && !supervisor;

  useEffect(() => {
    if (denegado) router.replace("/login");
  }, [denegado, router]);

  if (sesion === undefined) return { estado: "cargando" };
  if (!supervisor) return { estado: "denegado" };
  return { estado: "ok", supervisor };
}

/** Torneos que el admin le asignó al supervisor (públicos o privados). */
export function torneosDeSupervisor(supervisor: Supervisor): Torneo[] {
  return TORNEOS.filter((t) => supervisor.torneosIds.includes(t.id));
}