import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSesion } from "@/lib/sesion";

export type AccesoJugador =
  | { estado: "cargando" }
  | { estado: "denegado" }
  | { estado: "ok"; usuario: string };

/** Si no hay sesión de jugador válida, manda a /login. (La protección real la tiene que hacer el backend.) */
export function useAccesoJugador(): AccesoJugador {
  const router = useRouter();
  const sesion = useSesion();

  const denegado = sesion !== undefined && sesion?.rol !== "jugador";

  useEffect(() => {
    if (denegado) router.replace("/login");
  }, [denegado, router]);

  if (sesion === undefined) return { estado: "cargando" };
  if (!sesion || sesion.rol !== "jugador") return { estado: "denegado" };
  return { estado: "ok", usuario: sesion.usuario };
}
