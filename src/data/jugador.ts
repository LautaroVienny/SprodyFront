// src/data/jugador.ts

// Datos mock del jugador que inició sesión (el que pronostica). El día de mañana
// esto lo devuelve el backend según el usuario logueado; por ahora es siempre
// el mismo jugador de prueba.
//
// Las inscripciones y los pronósticos se guardan en memoria: se mantienen
// mientras navegás entre pantallas, pero se reinician al recargar la página.

import { TORNEOS, type PartidoFixture, type Torneo } from "@/data/torneos";

export const JUGADOR_ACTUAL = {
  id: "jugador-actual",
  nombre: "Juan",
  apellido: "Gómez",
  email: "juan@gmail.com",
  ciudad: "Baradero",
};

export type Pronostico = {
  golesLocal: number;
  golesVisitante: number;
};

// ---------- Puntuación (plantilla "Clásica") ----------
// 3 puntos por resultado exacto, 1 punto por acertar ganador o empate.
export const PUNTOS_EXACTO = 3;
export const PUNTOS_GANADOR = 1;

export type ResultadoPronostico = "exacto" | "ganador" | "fallado";

function signo(local: number, visitante: number) {
  return Math.sign(local - visitante); // 1 gana local, 0 empate, -1 gana visitante
}

export function evaluarPronostico(
  pronostico: Pronostico,
  partido: PartidoFixture
): ResultadoPronostico | null {
  if (!partido.jugado || partido.golesLocal === undefined || partido.golesVisitante === undefined) {
    return null;
  }
  if (
    pronostico.golesLocal === partido.golesLocal &&
    pronostico.golesVisitante === partido.golesVisitante
  ) {
    return "exacto";
  }
  if (
    signo(pronostico.golesLocal, pronostico.golesVisitante) ===
    signo(partido.golesLocal, partido.golesVisitante)
  ) {
    return "ganador";
  }
  return "fallado";
}

export function puntosDe(resultado: ResultadoPronostico | null): number {
  if (resultado === "exacto") return PUNTOS_EXACTO;
  if (resultado === "ganador") return PUNTOS_GANADOR;
  return 0;
}

// ---------- Favoritos ----------
// Persistencia en sesión del navegador mientras se integra con la tabla torneo_favoritos del backend.
const CLAVE_FAVORITOS = "sprody.favoritos";

function leerFavoritosStorage(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const data = window.sessionStorage.getItem(CLAVE_FAVORITOS);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function guardarFavoritosStorage(lista: string[]) {
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(lista));
      window.dispatchEvent(new Event("sprody:favoritos-cambio"));
    } catch {
      // Ignorar si storage falla
    }
  }
}

export function getFavoritos(): string[] {
  return leerFavoritosStorage();
}

export function esFavorito(torneoId: string): boolean {
  return leerFavoritosStorage().includes(torneoId);
}

export function toggleFavorito(torneoId: string): boolean {
  const lista = leerFavoritosStorage();
  const idx = lista.indexOf(torneoId);
  let esFav = false;
  if (idx >= 0) {
    lista.splice(idx, 1);
    esFav = false;
  } else {
    lista.push(torneoId);
    esFav = true;
  }
  guardarFavoritosStorage(lista);
  return esFav;
}

// ---------- Inscripciones ----------
const CLAVE_INSCRIPCIONES = "sprody.inscripciones";
const INSCRIPCIONES_DEFECTO = ["torneo-inicial-baradero-2026", "champions-league"];

function getInscripciones(): string[] {
  if (typeof window === "undefined") return INSCRIPCIONES_DEFECTO;
  try {
    const guardadas = window.sessionStorage.getItem(CLAVE_INSCRIPCIONES);
    if (!guardadas) {
      window.sessionStorage.setItem(CLAVE_INSCRIPCIONES, JSON.stringify(INSCRIPCIONES_DEFECTO));
      return INSCRIPCIONES_DEFECTO;
    }
    return JSON.parse(guardadas);
  } catch {
    return INSCRIPCIONES_DEFECTO;
  }
}

function setInscripciones(lista: string[]) {
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(CLAVE_INSCRIPCIONES, JSON.stringify(lista));
    } catch {
      // Ignorar si storage falla
    }
  }
}

export function estaInscripto(torneoId: string): boolean {
  return getInscripciones().includes(torneoId);
}

export function inscribirEnTorneo(torneoId: string) {
  const lista = getInscripciones();
  if (!lista.includes(torneoId)) {
    lista.push(torneoId);
    setInscripciones(lista);
  }
}

export function torneosInscriptos(): Torneo[] {
  const lista = getInscripciones();
  return TORNEOS.filter((t) => lista.includes(t.id));
}

/** Torneos públicos en los que el jugador se puede inscribir (no terminados). */
export function torneosDisponibles(): Torneo[] {
  return TORNEOS.filter((t) => (t.publico ?? true) && t.estado !== "Finalizado");
}

// ---------- Pronósticos ----------
// Clave: id del partido (ver fixture en src/data/torneos.ts).
const pronosticos: Record<string, Pronostico> = {
  "f1-p1": { golesLocal: 1, golesVisitante: 1 }, // Aston Birra vs La Catedral (sin jugar)
  "f1-p2": { golesLocal: 2, golesVisitante: 1 }, // Boca 2-1 River (jugado: exacto)
  "f2-p2": { golesLocal: 2, golesVisitante: 0 }, // La Catedral 1-1 Boca (jugado: fallado)
};

export function getPronosticos(): Record<string, Pronostico> {
  return { ...pronosticos };
}

export function guardarPronostico(partidoId: string, pronostico: Pronostico) {
  // TODO: conectar con el backend real para guardar el pronóstico.
  pronosticos[partidoId] = pronostico;
}

// ---------- Helpers de fixture ----------
export function partidosDe(torneo: Torneo): PartidoFixture[] {
  return (torneo.fixture ?? []).flatMap((f) => f.partidos);
}

export function proximoPartido(torneo: Torneo): PartidoFixture | undefined {
  return partidosDe(torneo).find((p) => !p.jugado);
}

export function nombreEquipo(torneo: Torneo, equipoId: string): string {
  return torneo.equipos.find((e) => e.id === equipoId)?.nombre ?? "Equipo";
}

/** Puntos que lleva el jugador actual en un torneo, según sus pronósticos. */
export function puntosDelJugadorEn(torneo: Torneo, lista = pronosticos): number {
  return partidosDe(torneo).reduce((total, p) => {
    const pron = lista[p.id];
    return pron ? total + puntosDe(evaluarPronostico(pron, p)) : total;
  }, 0);
}

// ---------- Ranking de jugadores (mock) ----------
export type FilaRanking = {
  id: string;
  nombre: string;
  puntos: number;
  esVos?: boolean;
};

const OTROS_JUGADORES: Record<string, FilaRanking[]> = {
  "torneo-inicial-baradero-2026": [
    { id: "u1", nombre: "Lautaro Martinez", puntos: 6 },
    { id: "u2", nombre: "Jorge Campos", puntos: 4 },
    { id: "u3", nombre: "Juan Ramirez", puntos: 3 },
    { id: "u4", nombre: "Mateo Fernández", puntos: 2 },
    { id: "u5", nombre: "Franco Díaz", puntos: 1 },
    { id: "u6", nombre: "Tomás Ríos", puntos: 0 },
  ],
  "champions-league": [
    { id: "u7", nombre: "Lucas Medina", puntos: 0 },
    { id: "u8", nombre: "Agustín Rolón", puntos: 0 },
  ],
};

export function rankingDe(torneo: Torneo, lista = pronosticos): FilaRanking[] {
  const otros = OTROS_JUGADORES[torneo.id] ?? [];
  const yo: FilaRanking = {
    id: JUGADOR_ACTUAL.id,
    nombre: `${JUGADOR_ACTUAL.nombre} ${JUGADOR_ACTUAL.apellido}`,
    puntos: puntosDelJugadorEn(torneo, lista),
    esVos: true,
  };
  const filas = estaInscripto(torneo.id) ? [...otros, yo] : otros;
  return filas.sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre));
}