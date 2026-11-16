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