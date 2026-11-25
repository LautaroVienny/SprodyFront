export interface CrearTorneoPayload {
  nombre: string;
  deporteId: string;
  formato: "liga" | "eliminacion" | "grupos";
  visibilidad: "publico" | "privado";
  cantidadRondas: number;
  ciudad?: string;
  complejo?: string;
  puestosConPremio?: number;
}

export interface TorneoCreadoResponse {
  id: string;
  nombre: string;
  organizadorId: string;
  deporteId: string;
  formato: string;
  visibilidad: string;
  cantidadRondas: number;
  ciudad: string | null;
  complejo: string | null;
  fechaLimitePronosticos: string | null;
  criterioDesempate: string;
  puestosConPremio: number;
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
  formato?: "liga" | "eliminacion" | "grupos";
  visibilidad?: "publico" | "privado";
  cantidadRondas?: number;
  ciudad?: string | null;
  complejo?: string | null;
  fechaLimitePronosticos?: string | null;
  criterioDesempate?: "puntos_diferencia_goles" | "puntos_aciertos_fecha";
  puestosConPremio?: number;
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