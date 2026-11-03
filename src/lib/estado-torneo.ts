import type { EstadoTorneo } from "@/data/torneos";

export function pillClase(estado: EstadoTorneo): string {
  if (estado === "En curso") return "bo-pill bo-pill-lima";
  if (estado === "Finalizado") return "bo-pill bo-pill-dark";
  return "bo-pill";
}