

export type EstadoInscripcion = "Pendiente" | "Aceptada" | "Rechazada";

export type Inscripcion = {
  id: string;
  torneoId: string;
  /** Id del jugador en data/jugadores.ts (rol jugador). */
  jugadorId: string;
  nombre: string;
  apellido: string;
  /** Fecha en que se anotó, ya formateada para mostrar (dd/mm/aaaa). */
  fechaInscripcion: string;
  estado: EstadoInscripcion;
};

export const INSCRIPCIONES: Inscripcion[] = [
  { id: "ins-1", torneoId: "torneo-inicial-baradero-2026", jugadorId: "j19", nombre: "Matías", apellido: "Acosta", fechaInscripcion: "02/11/2026", estado: "Pendiente" },
  { id: "ins-2", torneoId: "torneo-inicial-baradero-2026", jugadorId: "j20", nombre: "Joaquín", apellido: "Benítez", fechaInscripcion: "02/11/2026", estado: "Pendiente" },
  { id: "ins-3", torneoId: "torneo-inicial-baradero-2026", jugadorId: "j21", nombre: "Facundo", apellido: "Ledesma", fechaInscripcion: "03/11/2026", estado: "Pendiente" },
  { id: "ins-4", torneoId: "champions-league", jugadorId: "j22", nombre: "Nahuel", apellido: "Ortiz", fechaInscripcion: "01/11/2026", estado: "Pendiente" },
];

/** Inscripciones pendientes de un torneo. */
export function inscripcionesPendientes(torneoId: string): Inscripcion[] {
  return INSCRIPCIONES.filter((i) => i.torneoId === torneoId && i.estado === "Pendiente");
}