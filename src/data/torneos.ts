
export type EstadoTorneo = "En curso" | "Próximo" | "Finalizado";

export type PartidoPendiente = {
  partido: string;
  fecha: string;
};

export type Equipo = {
  id: string;
  nombre: string;
  puntos: number;
  jugadores: string[];
  /** Data URL de la imagen del escudo que cargó el admin (opcional). */
  escudo?: string;
};

export type Goleador = {
  jugador: string;
  equipoId: string;
};

export type PartidoFixture = {
  id: string;
  equipoLocalId: string;
  equipoVisitanteId: string;
  fecha: string;
  hora: string;
  cierre: string;
  jugado: boolean;
  golesLocal?: number;
  golesVisitante?: number;
  goleadores?: Goleador[];
};

export type Fecha = {
  numero: number;
  partidos: PartidoFixture[];
};

export type Torneo = {
  id: string;
  nombre: string;
  deporte: string;
  estado: EstadoTorneo;
  jugadores: number;
  pozo: string;
  partidosPendientes: PartidoPendiente[];
  equipos: Equipo[];
  /** Fixture por fecha (opcional: no todos los torneos lo tienen cargado todavía). */
  fixture?: Fecha[];
  /** Cantidad de ganadores premiados configurados por el admin (1, 2 o 3). */
  cantidadGanadores?: 1 | 2 | 3;
  publico?: boolean;
  /** Valor/costo de la inscripción al torneo (ej: "$5.000"). */
  costoInscripcion?: string;
  /** Alias bancario o de billetera virtual para transferir la inscripción (ej: "torneo.sprody.mp"). */
  aliasTransferencia?: string;
  /** Ciudad donde se realiza el torneo (ej: "Baradero"). */
  ciudad?: string;
  /** Complejo o dirección donde se disputan los partidos (ej: "Complejo La Cantera - San Martín 450"). */
  direccion?: string;
};

export function esVisibleParaInvitados(torneo: Torneo): boolean {
  return (torneo.publico ?? true);
}

/** Devuelve la URL de invitación / acceso al torneo para compartir a los jugadores */
export function obtenerLinkInvitacionTorneo(torneoId: string): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/jugador/torneos/${torneoId}`;
  }
  return `https://sprody.app/jugador/torneos/${torneoId}`;
}

export const TORNEOS: Torneo[] = [

  {
    id: "ba965854-b93a-49f2-b305-fe2caef378bb",
    nombre: "Torneo Prueba Backend",
    deporte: "Fútbol",
    estado: "En curso",
    publico: false, 
    jugadores: 0,
    pozo: "$50.000",
    costoInscripcion: "$5.000",
    aliasTransferencia: "prueba.sprody.mp",
    ciudad: "CABA",
    direccion: "Complejo Central",
    cantidadGanadores: 1,
    partidosPendientes: [],
    equipos: [],
    fixture: [],
  },

  {
    id: "torneo-inicial-baradero-2026",
    nombre: "Torneo Inicial Baradero 2026",
    deporte: "Fútbol",
    estado: "En curso",
    publico: true,
    jugadores: 19,
    pozo: "$190.000",
    ciudad: "Baradero",
    direccion: "Complejo Sport Baradero - San Martín 1250",
    cantidadGanadores: 3,
    partidosPendientes: [
      { partido: "La Catedral vs La Estación", fecha: "Sáb 17 · 14:00" },
      { partido: "Boca Juniors vs River Plate", fecha: "Sáb 17 · 18:00" },
      { partido: "Aston Birra vs Lanús", fecha: "Dom 18 · 14:00" },
    ],
    equipos: [
      { id: "la-catedral", nombre: "La Catedral", puntos: 18, jugadores: ["Tomás Ríos", "Nico Paz", "Fede Álvarez", "Juan Cruz Gómez"] },
      { id: "la-estacion", nombre: "La Estación", puntos: 15, jugadores: ["Lucas Medina", "Ezequiel Soto", "Martín Giménez"] },
      { id: "boca-juniors", nombre: "Boca Juniors", puntos: 21, jugadores: ["Agustín Rolón", "Franco Díaz", "Ian Suárez", "Valentín Cruz"] },
      { id: "river-plate", nombre: "River Plate", puntos: 19, jugadores: ["Bruno Castro", "Thiago Ponce", "Ramiro Lima"] },
      { id: "aston-birra", nombre: "Aston Birra", puntos: 12, jugadores: ["Santiago Molina", "Lautaro Veron"] },
      { id: "lanus", nombre: "Lanús", puntos: 14, jugadores: ["Gastón Herrera", "Ulises Peralta", "Ian Benítez"] },
    ],
    fixture: [
      {
        numero: 1,
        partidos: [
          {
            id: "f1-p1",
            equipoLocalId: "aston-birra",
            equipoVisitanteId: "la-catedral",
            fecha: "17/12",
            hora: "14:00 Hs",
            cierre: "Cierra sáb 13:30",
            jugado: false,
          },
          {
            id: "f1-p2",
            equipoLocalId: "boca-juniors",
            equipoVisitanteId: "river-plate",
            fecha: "17/12",
            hora: "18:00 Hs",
            cierre: "Cierra sáb 17:30",
            jugado: true,
            golesLocal: 2,
            golesVisitante: 1,
            goleadores: [
              { jugador: "Agustín Rolón", equipoId: "boca-juniors" },
              { jugador: "Franco Díaz", equipoId: "boca-juniors" },
              { jugador: "Bruno Castro", equipoId: "river-plate" },
            ],
          },
        ],
      },
      {
        numero: 2,
        partidos: [
          {
            id: "f2-p1",
            equipoLocalId: "la-estacion",
            equipoVisitanteId: "lanus",
            fecha: "18/12",
            hora: "14:00 Hs",
            cierre: "Cierra dom 13:30",
            jugado: false,
          },
          {
            id: "f2-p2",
            equipoLocalId: "la-catedral",
            equipoVisitanteId: "boca-juniors",
            fecha: "18/12",
            hora: "18:00 Hs",
            cierre: "Cierra dom 17:30",
            jugado: true,
            golesLocal: 1,
            golesVisitante: 1,
            goleadores: [
              { jugador: "Tomás Ríos", equipoId: "la-catedral" },
              { jugador: "Ian Suárez", equipoId: "boca-juniors" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "champions-league",
    nombre: "Champions League",
    deporte: "Fútbol",
    estado: "En curso",
    publico: false,
    jugadores: 5,
    pozo: "$75.000",
    costoInscripcion: "$15.000",
    aliasTransferencia: "champions.sprody.mp",
    ciudad: "Buenos Aires",
    direccion: "Club Ciudad - Av. del Libertador 7501",
    partidosPendientes: [{ partido: "Real Madrid vs Man City", fecha: "Mar 20 · 21:00" }],
    equipos: [
      { id: "real-madrid", nombre: "Real Madrid", puntos: 24, jugadores: ["J. Bellingham", "V. Júnior", "F. Valverde"] },
      { id: "man-city", nombre: "Manchester City", puntos: 22, jugadores: ["E. Haaland", "K. De Bruyne"] },
    ],
  },
  {
    id: "copa-padel",
    nombre: "Copa Pádel",
    deporte: "Pádel",
    estado: "Próximo",
    publico: true,
    jugadores: 0,
    pozo: "$50.000",
    ciudad: "Rosario",
    direccion: "Complejo Pádel Park - Av. Pellegrini 2400",
    partidosPendientes: [],
    equipos: [],
  },
  {
    id: "torneo-clausura-2025",
    nombre: "Torneo Clausura 2025",
    deporte: "Fútbol",
    estado: "Finalizado",
    publico: true,
    jugadores: 4,
    pozo: "-",
    ciudad: "Baradero",
    direccion: "Club Atlético Baradero - San Martín 450",
    partidosPendientes: [],
    equipos: [
      { id: "la-catedral-2025", nombre: "La Catedral", puntos: 32, jugadores: ["Tomás Ríos", "Nico Paz"] },
      { id: "la-estacion-2025", nombre: "La Estación", puntos: 28, jugadores: ["Lucas Medina", "Ezequiel Soto"] },
    ],
  },
];

/**
 * Parsea un monto de inscripción (ej: "$10.000", "10000", "Gratis", "Gratuito", "$ 5.000")
 * y retorna el valor numérico. Si es 0 o no se puede parsear o dice gratis, devuelve 0.
 */
export function parsearMontoInscripcion(costo?: string): number {
  if (!costo) return 0;
  const normalizado = costo.trim().toLowerCase();
  if (
    normalizado === "gratis" ||
    normalizado === "gratuito" ||
    normalizado === "libre" ||
    normalizado === "-" ||
    normalizado === "$0" ||
    normalizado === "0"
  ) {
    return 0;
  }
  // Extraer solo dígitos
  const digitos = normalizado.replace(/\D/g, "");
  if (!digitos) return 0;
  return Number(digitos) || 0;
}

/**
 * Calcula el pozo a partir del valor de inscripción y la cantidad de participantes aceptados.
 * Pozo = participantes * costo.
 * Si el torneo es gratuito o el resultado es 0, devuelve "-".
 */
export function calcularPozo(costo?: string, participantes: number = 0): string {
  const monto = parsearMontoInscripcion(costo);
  const total = monto * Math.max(0, participantes);
  if (total <= 0) return "-";
  return `$${total.toLocaleString("es-AR")}`;
}

/**
 * Obtiene la lista única de participantes de un torneo (a partir de sus equipos).
 */
export function obtenerParticipantesTorneo(torneo?: Torneo | null): string[] {
  if (!torneo) return [];
  const todos = (torneo.equipos ?? []).flatMap((e) => e.jugadores ?? []);
  return Array.from(new Set(todos));
}

/**
 * Cantidad real de participantes de un torneo según sus equipos/jugadores aceptados.
 */
export function obtenerCantidadJugadores(torneo?: Torneo | null): number {
  return obtenerParticipantesTorneo(torneo).length;
}

export function getTorneo(id: string): Torneo | undefined {
  return TORNEOS.find((t) => t.id === id);
}

/**
 * Agrega un nuevo torneo a la lista en memoria.
 */
export function agregarTorneo(nuevo: Torneo) {
  // Evitar duplicados por id si ya existiera
  const idx = TORNEOS.findIndex((t) => t.id === nuevo.id);
  if (idx >= 0) {
    TORNEOS[idx] = nuevo;
  } else {
    // Insertamos al principio para que se vea reflejado inmediatamente en la lista
    TORNEOS.unshift(nuevo);
  }
}

/**
 * Actualiza un torneo existente.
 */
export function actualizarTorneo(id: string, datos: Partial<Torneo>): boolean {
  const t = TORNEOS.find((item) => item.id === id);
  if (!t) return false;
  Object.assign(t, datos);
  return true;
}

/**
 * Elimina un torneo de la lista.
 */
export function eliminarTorneo(id: string): boolean {
  const idx = TORNEOS.findIndex((item) => item.id === id);
  if (idx === -1) return false;
  TORNEOS.splice(idx, 1);
  return true;
}

