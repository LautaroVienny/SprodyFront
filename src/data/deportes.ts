// src/data/deportes.ts

// Base de datos mock de los deportes disponibles en el sistema (ABM de deportes
// del backoffice). El día de mañana esto se reemplaza por una consulta real al
// backend, pero la forma de los datos se mantiene.

import { TORNEOS } from "@/data/torneos";

export type TipoPuntuacion = "Clásica" | "Por sets";

export const TIPOS_PUNTUACION: TipoPuntuacion[] = ["Clásica", "Por sets"];

export type Deporte = {
  id: string;
  nombre: string;
  /**
   * Define cómo se cargan los resultados y los pronósticos del deporte:
   * - "Clásica": por goles o puntos (fútbol, básquet).
   * - "Por sets": por sets ganados (tenis, pádel, vóley).
   */
  tipoPuntuacion: TipoPuntuacion;
};

export const DEPORTES: Deporte[] = [
  { id: "futbol", nombre: "Fútbol", tipoPuntuacion: "Clásica" },
  { id: "basquet", nombre: "Básquet", tipoPuntuacion: "Clásica" },
  { id: "padel", nombre: "Pádel", tipoPuntuacion: "Por sets" },
  { id: "tenis", nombre: "Tenis", tipoPuntuacion: "Por sets" },
];

/** Torneos en curso o próximos que usan este deporte. */
export function torneosActivosDe(nombreDeporte: string): number {
  return TORNEOS.filter((t) => t.deporte === nombreDeporte && t.estado !== "Finalizado").length;
}

/** Todos los torneos (incluidos los finalizados) que usan este deporte. */
export function torneosAsociadosDe(nombreDeporte: string): number {
  return TORNEOS.filter((t) => t.deporte === nombreDeporte).length;
}