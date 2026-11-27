export interface CrearTorneoPayload {
  nombre: string;
  deporteId: string;
  plantillaId?: string;
  formato: "liga" | "eliminacion" | "grupos";
  visibilidad: "publico" | "privado";
  cantidadRondas: number;
  ciudad?: string;
  complejo?: string;
  puestosConPremio?: number;
  /** Pesos enteros (1..999.999.999). Solo privados; siempre junto con el alias. Sin la clave = gratis. */
  costoInscripcion?: number | null;
  /** Alias o CBU/CVU (formato BCRA). Solo privados; siempre junto con el costo. */
  aliasTransferencia?: string | null;
}

export interface TorneoCreadoResponse {
  id: string;
  nombre: string;
  organizadorId: string;
  deporteId: string;
  plantillaId: string | null;
  formato: string;
  visibilidad: string;
  cantidadRondas: number;
  ciudad: string | null;
  complejo: string | null;
  fechaLimitePronosticos: string | null;
  criterioDesempate: string;
  puestosConPremio: number;
  /** null = gratis. */
  costoInscripcion: number | null;
  aliasTransferencia: string | null;
}

export interface GenerarInvitacionResponse {
  token: string;
  ruta: string;
}

export interface ResolverInvitacionResponse {
  torneoId: string;
  nombre: string;
  redirigirA: string;
}

export interface ActualizarTorneoPayload {
  nombre?: string;
  deporteId?: string;
  plantillaId?: string | null;
  formato?: "liga" | "eliminacion" | "grupos";
  visibilidad?: "publico" | "privado";
  cantidadRondas?: number;
  ciudad?: string | null;
  complejo?: string | null;
  fechaLimitePronosticos?: string | null;
  criterioDesempate?: "puntos_diferencia_goles" | "puntos_aciertos_fecha";
  puestosConPremio?: number;
  /** null = pasar a gratis (el back borra también el alias). */
  costoInscripcion?: number | null;
  aliasTransferencia?: string | null;
}

export interface RespuestaUnirseTorneo {
  resultado: "ingresado" | "solicitud_pendiente";
  solicitud?: SolicitudIngresoResponse;
}

export interface SolicitudIngresoResponse {
  id: string;
  torneoId: string;
  usuarioId: string;
  estado: "pendiente" | "aceptada" | "rechazada";
  solicitadaEn: string;
  resueltaEn: string | null;
  resueltaPor: string | null;
  usuario?: {
    nombre: string;
    apellido?: string | null;
    email: string;
  };
  solicitante?: {
    id: string;
    nombre: string;
    apellido: string | null;
    email: string;
  };
}

export interface SupervisorTorneoResponse {
  usuarioId: string;
  email: string;
  nombre: string;
  apellido: string | null;
  asignadoEn: string;
}

export interface AsignarSupervisorPayload {
  usuarioId: string;
}

export interface ListarTorneosParams {
  page?: number;
  limit?: number;
  busqueda?: string;
  deporteId?: string;
  tipo?: "publico" | "privado";
  soloMisTorneos?: boolean;
  todos?: boolean;
}

export interface TorneoCardResponse {
  id: string;
  nombre: string;
  deporteId?: string;
  deporteNombre: string;
  visibilidad: "publico" | "privado";
  cantidadParticipantes: number;
  organizadorId?: string;
  plantillaId?: string | null;
  cantidadRondas?: number;
  formato?: string;
  descripcion?: string | null;
  ciudad?: string | null;
  complejo?: string | null;
  fechaLimitePronosticos?: string | null;
  criterioDesempate?: string;
  puestosConPremio?: number;
  /** Solo en la tarjeta completa. */
  estado?: "activo" | "finalizado";
  /**
   * Inscripción. Clave ausente = no se puede ver (sin sesión); null = gratis.
   * Viene en la tarjeta completa y, con sesión, en la reducida.
   */
  costoInscripcion?: number | null;
  aliasTransferencia?: string | null;
}

export interface TorneoPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface TorneosPageResponse {
  data: TorneoCardResponse[];
  meta: TorneoPaginationMeta;
}

export interface StandingUser {
  id: string;
  nombre: string;
  apellido: string | null;
}

export interface StandingItem {
  posicion: number;
  usuario: StandingUser;
  puntos: number;
  aciertosExactos: number;
  aciertosGanador: number;
  pronosticosEvaluados: number;
  recibePremio: boolean;
}

export interface StandingPageResponse {
  data: StandingItem[];
  meta: TorneoPaginationMeta;
}

export interface ParticipanteUser {
  id: string;
  nombre: string;
  apellido: string | null;
  email: string;
}

export interface ParticipanteItem {
  usuario: ParticipanteUser;
  fechaAlta: string;
  puntos: number;
  puesto: number | null;
  esOrganizador: boolean;
  esSupervisor: boolean;
}

export interface ParticipantesPageResponse {
  data: ParticipanteItem[];
  meta: TorneoPaginationMeta;
}

export interface EquipoResponse {
  id: string;
  nombre: string;
}

export interface CrearEquipoPayload {
  nombre: string;
}

export interface MatchTeamItem {
  id: string;
  nombre: string;
}

export interface MatchItemResponse {
  id: string;
  jornada: number;
  fecha: string | null;
  estado: "pendiente" | "jugado";
  local: MatchTeamItem;
  visitante: MatchTeamItem;
  marcadorLocal: number | null;
  marcadorVisitante: number | null;
  cierrePronosticos: string | null;
  pronosticosAbiertos: boolean;
}

export interface RoundSummaryItem {
  numero: number;
  partidos: number;
  pendientes: number;
}

export interface MatchdayResponse {
  data: MatchItemResponse[];
  meta: {
    jornada: number;
    totalJornadas: number;
    jornadas: RoundSummaryItem[];
  };
}

export interface CrearPartidoPayload {
  localId: string;
  visitanteId: string;
  fecha?: string | null;
}

export interface CargarResultadoPayload {
  marcadorLocal: number;
  marcadorVisitante: number;
}

export interface ResultadoResponse {
  partido: MatchItemResponse;
  pronosticosEvaluados: number;
  posicionesActualizadas: number;
  correccion: boolean;
}

export interface PredictionItemResponse {
  id: string;
  partidoId: string;
  marcadorLocal: number;
  marcadorVisitante: number;
  puntosObtenidos: number | null;
  cargadoPorSupervisor: boolean;
  actualizadoEn: string;
  creado: boolean;
}

export interface MyPredictionRowResponse {
  partido: MatchItemResponse;
  pronostico: PredictionItemResponse | null;
  cerrado: boolean;
}

export interface MyPredictionsResponse {
  items: MyPredictionRowResponse[];
}

export interface UpsertPredictionPayload {
  marcadorLocal: number;
  marcadorVisitante: number;
  usuarioId?: string;
}

export interface EditarPartidoPayload {
  localId?: string;
  visitanteId?: string;
  fecha?: string | null;
}

/** `motivo` de los 409 de DELETE /torneos/:torneoId/partidos/:partidoId. */
export type MotivoConflictoPartido = "con_pronosticos" | "partido_jugado" | "torneo_finalizado";

// --- Catálogo (GET /deportes, GET /plantillas) ---
export interface DeporteResponse {
  id: string;
  nombre: string;
  tipoMarcador: "goles" | "puntos" | "sets";
}

export interface PlantillaResponse {
  id: string;
  deporteId: string;
  nombre: string;
  descripcion: string | null;
  tipo: "sistema" | "personalizada";
  organizadorId: string | null;
  reglas: { resultadoExacto: number; aciertoGanador: number };
}
