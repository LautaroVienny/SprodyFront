import type { EstadoTorneo, Torneo } from "@/data/torneos";

export function pillClase(estado: EstadoTorneo): string {
  if (estado === "En curso") return "bo-pill bo-pill-lima";
  if (estado === "Finalizado") return "bo-pill bo-pill-dark";
  return "bo-pill";
}

export function pillVisibilidad(publico?: boolean): { texto: string; clase: string } {
  const esPublico = publico ?? true;
  return esPublico
    ? { texto: "Público", clase: "bo-pill bo-pill-publico" }
    : { texto: "Privado", clase: "bo-pill bo-pill-privado" };
}