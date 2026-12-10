import { 
  GeoItem, 
  RegistroPayload, 
  LoginPayload, 
  AuthResponse,
  ForgotPasswordPayload,
  ResetPasswordPayload,
  UsuarioResponse,
  ChangePasswordPayload,
  UpdateProfilePayload,
  UsuarioBusquedaItem,
  UsuariosBusquedaResponse,
} from "./types/auth"; // 

import { CrearTorneoPayload, TorneoCreadoResponse, GenerarInvitacionResponse, 
  ResolverInvitacionResponse, ActualizarTorneoPayload, AsignarSupervisorPayload, 
  SupervisorTorneoResponse, RespuestaUnirseTorneo, SolicitudIngresoResponse,
  ListarTorneosParams, TorneosPageResponse, StandingPageResponse,
  DeporteResponse, PlantillaResponse} from "./types/torneos";
import { borrarSesionLocal } from "./sesion-store";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

/**
 * Error de la API con el código HTTP y el cuerpo, para decidir qué mostrar sin comparar textos
 * (por ejemplo, los 409 de partidos traen `motivo`). Extiende Error: mensajeDeError() sigue andando.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly datos: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// --- Sesión: renovación automática del access token ---
// El access token dura poco (JWT_ACCESS_TTL). Si un pedido responde 401, se renueva con
// POST /auth/refresh (cookie sprody_refresh) y se reintenta una sola vez. El refresh rota el
// token, así que entre pestañas se serializa con la Web Locks API: si otra pestaña ya renovó,
// el reintento sale bien con las cookies nuevas y no se vuelve a llamar a /auth/refresh.

// Rutas que no se renuevan: las que abren o cierran sesión, o no la necesitan.
const RUTAS_SIN_RENOVACION = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/forgot-password",
  "/auth/reset-password",
];

let renovacionEnCurso: Promise<boolean> | null = null;

async function pedirRenovacion(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, { method: "POST", credentials: "include" });
    return res.ok;
  } catch {
    return false;
  }
}

/** Renueva la sesión una sola vez por pestaña y, si el navegador lo soporta, de a una pestaña. */
function renovarSesion(): Promise<boolean> {
  if (!renovacionEnCurso) {
    const conLock = async () => {
      // Si otra pestaña renovó mientras esperábamos el lock, /auth/me ya responde bien.
      const previo = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
      if (previo.ok) return true;
      return pedirRenovacion();
    };
    const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
    const enCurso: Promise<boolean> = (
      locks ? locks.request("sprody-refresh", conLock).then((r) => r) : conLock()
    ).finally(() => {
      renovacionEnCurso = null;
    });
    renovacionEnCurso = enCurso;
    return enCurso;
  }
  return renovacionEnCurso;
}

/** fetch con cookies que, ante un 401, renueva la sesión y reintenta una vez. */
async function fetchConSesion(url: string, init: RequestInit = {}): Promise<Response> {
  const opciones: RequestInit = { ...init, credentials: "include" };
  const res = await fetch(url, opciones);
  const ruta = url.startsWith(API_URL) ? url.slice(API_URL.length).split("?")[0] : url;
  if (res.status !== 401 || RUTAS_SIN_RENOVACION.includes(ruta)) return res;

  const renovada = await renovarSesion();
  if (!renovada) {
    // La sesión murió (refresh vencido o revocado): se cierra en todas las pestañas.
    borrarSesionLocal();
    return res;
  }
  return fetch(url, opciones);
}

// --- Servicios de Geografía ---

export async function fetchPaises(): Promise<GeoItem[]> {
  const res = await fetchConSesion(`${API_URL}/geo/paises`);
  if (!res.ok) throw new Error("Error al obtener los países");
  return res.json();
}

export async function fetchProvincias(paisId: number): Promise<GeoItem[]> {
  const res = await fetchConSesion(`${API_URL}/geo/paises/${paisId}/provincias`);
  if (!res.ok) throw new Error("Error al obtener las provincias");
  return res.json();
}

export async function fetchCiudades(paisId: number, provinciaId: number): Promise<GeoItem[]> {
  const res = await fetchConSesion(`${API_URL}/geo/paises/${paisId}/provincias/${provinciaId}/ciudades`);
  if (!res.ok) throw new Error("Error al obtener las ciudades");
  return res.json();
}

// --- Servicios de Autenticación ---

export async function apiRegister(payload: RegistroPayload): Promise<AuthResponse> {
  const res = await fetchConSesion(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include", 
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al registrarse");
  }

  return data;
}

export async function apiLogin(payload: LoginPayload): Promise<AuthResponse> {
  const res = await fetchConSesion(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include", 
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Credenciales incorrectas");
  }

  return data;
}

// Solicita el restablecimiento de contraseña
export async function apiForgotPassword(datos: ForgotPasswordPayload): Promise<{ message: string }> {
  const res = await fetchConSesion(`${API_URL}/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al solicitar la recuperación");
  }
  return data;
}

// Envía la nueva contraseña con el token
export async function apiResetPassword(datos: ResetPasswordPayload): Promise<{ message: string }> {
  const res = await fetchConSesion(`${API_URL}/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "El token es inválido o expiró");
  }
  return data;
}

// Obtiene el perfil del usuario autenticado (lee la cookie de sesión)
export async function apiGetMe(): Promise<UsuarioResponse> {
  const res = await fetchConSesion(`${API_URL}/auth/me`, {
    method: "GET",
    credentials: "include", 
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "No autenticado");
  }

  return data;
}

// Cierra la sesión en el servidor y revoca cookies
export async function apiLogout(): Promise<void> {
  await fetchConSesion(`${API_URL}/auth/logout`, {
    method: "POST",
    credentials: "include", 
  });
}

// ==========================================
// SERVICIOS DE CATÁLOGO
// ==========================================

// Deportes activos (público). Los ids son distintos en cada ambiente: no hardcodearlos.
export async function apiListarDeportes(): Promise<DeporteResponse[]> {
  const res = await fetchConSesion(`${API_URL}/deportes`, { credentials: "include" });
  if (!res.ok) throw new Error("No se pudieron cargar los deportes");
  return res.json();
}

export async function apiListarDeportesAdmin(): Promise<(DeporteResponse & { activo?: boolean })[]> {
  const res = await fetchConSesion(`${API_URL}/deportes/admin`, { credentials: "include" });
  if (!res.ok) throw new Error("No se pudieron cargar los deportes");
  return res.json();
}

export async function apiCrearDeporte(body: {
  nombre: string;
  tipoMarcador: "goles" | "puntos" | "sets";
}): Promise<DeporteResponse> {
  const res = await fetchConSesion(`${API_URL}/deportes`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "No se pudo crear el deporte");
  return data;
}

export async function apiEditarDeporte(
  id: string,
  body: { nombre?: string; tipoMarcador?: "goles" | "puntos" | "sets"; activo?: boolean }
): Promise<DeporteResponse> {
  const res = await fetchConSesion(`${API_URL}/deportes/${id}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "No se pudo actualizar el deporte");
  return data;
}

export async function apiEliminarDeporte(id: string): Promise<void> {
  const res = await fetchConSesion(`${API_URL}/deportes/${id}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || "No se pudo eliminar el deporte");
  }
}

// Plantillas de puntuación visibles para el usuario (solo ADMIN/SADMIN).
export async function apiListarPlantillas(deporteId?: string): Promise<PlantillaResponse[]> {
  const query = deporteId ? `?deporteId=${encodeURIComponent(deporteId)}` : "";
  const res = await fetchConSesion(`${API_URL}/plantillas${query}`, { credentials: "include" });
  if (!res.ok) throw new Error("No se pudieron cargar las plantillas");
  return res.json();
}

// ==========================================
// SERVICIOS DE TORNEOS
// ==========================================

export async function apiCrearTorneo(datos: CrearTorneoPayload): Promise<TorneoCreadoResponse> {
  const res = await fetchConSesion(`${API_URL}/torneos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include", 
    body: JSON.stringify(datos),
  });

  const data = await res.json();
  if (!res.ok) {
    // Si el backend devuelve un arreglo de errores o un mensaje simple
    const msg = data.errors ? data.errors.map((e: { message: string }) => e.message).join(", ") : data.message;
    // ApiError conserva `datos.errors[{ field, message }]` para mostrar cada error en su campo.
    throw new ApiError(msg || "Error al crear el torneo", res.status, data);
  }

  return data;
}

// Genera el token de invitación para un torneo privado (solo ADMIN)
export async function apiGenerarInvitacion(torneoId: string): Promise<GenerarInvitacionResponse> {
  const res = await fetchConSesion(`${API_URL}/torneos/${torneoId}/invitacion`, {
    method: "POST",
    credentials: "include", 
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al generar la invitación");
  }

  return data;
}

// Resuelve a qué torneo apunta un token de invitación
export async function apiResolverInvitacion(token: string): Promise<ResolverInvitacionResponse> {
  const res = await fetchConSesion(`${API_URL}/torneos/invitacion/${token}`, {
    method: "GET",
    credentials: "include", 
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Invitación no válida o expirada");
  }

  return data;
}

// Edita un torneo existente en el backend (solo ADMIN u organizador)
export async function apiActualizarTorneo(
  torneoId: string,
  datos: ActualizarTorneoPayload
): Promise<TorneoCreadoResponse> {
  const res = await fetchConSesion(`${API_URL}/torneos/${torneoId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include", // 
    body: JSON.stringify(datos),
  });

  const data = await res.json();
  if (!res.ok) {
    const msg = data.errors ? data.errors.map((e: { message: string }) => e.message).join(", ") : data.message;
    throw new ApiError(msg || "Error al actualizar el torneo", res.status, data);
  }

  return data;
}

// Cambiar contraseña estando logueado
export async function apiChangePassword(payload: ChangePasswordPayload): Promise<AuthResponse> {
  const res = await fetchConSesion(`${API_URL}/auth/change-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    // Si el backend responde con la lista detallada de errores (ej: errors: [{ field, message }])
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      throw new Error(data.errors[0].message || data.message || "Error al cambiar la contraseña");
    }
    throw new Error(data.message || "Error al cambiar la contraseña");
  }
  return data;
}

// Actualizar datos del perfil de usuario
export async function apiUpdateProfile(usuarioId: string, payload: UpdateProfilePayload): Promise<UsuarioResponse> {
  const res = await fetchConSesion(`${API_URL}/usuarios/${usuarioId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      throw new Error(data.errors[0].message || data.message || "Error al actualizar el perfil");
    }
    throw new Error(data.message || "Error al actualizar el perfil");
  }
  return data;
}

// Unirse a un torneo (público: entra directo; privado: genera solicitud)
export async function apiUnirseTorneo(torneoId: string): Promise<RespuestaUnirseTorneo> {
  const res = await fetchConSesion(`${API_URL}/torneos/${torneoId}/unirse`, {
    method: "POST",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    const msg = data.errors ? data.errors.map((e: { message: string }) => e.message).join(", ") : data.message;
    throw new Error(msg || "Error al unirse al torneo");
  }
  return data;
}

// Obtener las solicitudes de ingreso de un torneo (ADMIN o SUPERVISOR)
export async function apiListarSolicitudes(
  torneoId: string,
  estado?: "pendiente" | "aceptada" | "rechazada"
): Promise<SolicitudIngresoResponse[]> {
  const url = estado
    ? `${API_URL}/torneos/${torneoId}/solicitudes?estado=${estado}`
    : `${API_URL}/torneos/${torneoId}/solicitudes`;
  const res = await fetchConSesion(url, {
    method: "GET",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al obtener las solicitudes");
  }
  // Compatibilidad: el backend ahora devuelve { data: [...], meta: {...} }
  if (data && Array.isArray(data.data)) {
    return data.data;
  }
  return Array.isArray(data) ? data : [];
}

// Aceptar solicitud de ingreso (ADMIN o SUPERVISOR)
export async function apiAceptarSolicitud(solicitudId: string): Promise<SolicitudIngresoResponse> {
  const res = await fetchConSesion(`${API_URL}/torneos/solicitudes/${solicitudId}/aceptar`, {
    method: "POST",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al aceptar la solicitud");
  }
  return data;
}

// Rechazar solicitud de ingreso (ADMIN o SUPERVISOR)
export async function apiRechazarSolicitud(solicitudId: string): Promise<SolicitudIngresoResponse> {
  const res = await fetchConSesion(`${API_URL}/torneos/solicitudes/${solicitudId}/rechazar`, {
    method: "POST",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al rechazar la solicitud");
  }
  return data;
}

// Listar supervisores de un torneo (ADMIN o SUPERVISOR)
export async function apiListarSupervisores(torneoId: string): Promise<SupervisorTorneoResponse[]> {
  const res = await fetchConSesion(`${API_URL}/torneos/${torneoId}/supervisores`, {
    method: "GET",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al obtener los supervisores del torneo");
  }
  return data;
}

// Asignar supervisor a un torneo (ADMIN)
/**
 * Torneos a los que se puede asignar un supervisor, reutilizando GET /torneos:
 * activos y organizados por el usuario (SADMIN: todos, con `todos=true`).
 * Recorre todas las páginas porque el back devuelve como máximo 50 por pedido.
 */
export async function apiListarTorneosAsignables(opciones: {
  usuarioId?: string;
  superadmin?: boolean;
}): Promise<import("./types/torneos").TorneoCardResponse[]> {
  const MAX_PAGINAS = 20;
  const todos: import("./types/torneos").TorneoCardResponse[] = [];
  for (let page = 1; page <= MAX_PAGINAS; page++) {
    const res = await apiListarTorneos({
      page,
      limit: 50,
      ...(opciones.superadmin ? { todos: true } : { soloMisTorneos: true }),
    });
    todos.push(...res.data);
    if (page >= res.meta.totalPages) break;
  }
  return todos.filter(
    (t) =>
      t.estado !== "finalizado" &&
      // soloMisTorneos también trae torneos donde el usuario es participante o supervisor.
      (opciones.superadmin || t.organizadorId === opciones.usuarioId)
  );
}

// Buscador de usuarios (solo ADMIN/SADMIN). `busqueda`: 3 a 100 caracteres.
export async function apiBuscarUsuarios(busqueda: string, limit = 10): Promise<UsuariosBusquedaResponse> {
  const query = new URLSearchParams({ busqueda, limit: String(limit) });
  const res = await fetchConSesion(`${API_URL}/usuarios?${query}`);
  const data = await res.json();
  if (!res.ok) {
    const msg = data.errors ? data.errors.map((e: { message: string }) => e.message).join(", ") : data.message;
    throw new Error(msg || "No se pudo buscar el usuario");
  }
  return data;
}

/**
 * Resuelve el usuario de un email exacto. Un ADMIN solo recibe el email (y por lo tanto el
 * match) cuando busca el email completo, así que se compara sin distinguir mayúsculas.
 * Devuelve null si no hay ningún usuario activo con ese email.
 */
export async function apiBuscarUsuarioPorEmail(email: string): Promise<UsuarioBusquedaItem | null> {
  const normalizado = email.trim().toLowerCase();
  const { items } = await apiBuscarUsuarios(normalizado);
  return items.find((u) => u.email?.toLowerCase() === normalizado) ?? null;
}

export async function apiAsignarSupervisor(
  torneoId: string,
  payload: AsignarSupervisorPayload
): Promise<SupervisorTorneoResponse> {
  const res = await fetchConSesion(`${API_URL}/torneos/${torneoId}/supervisores`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    const msg = data.errors ? data.errors.map((e: { message: string }) => e.message).join(", ") : data.message;
    throw new Error(msg || "Error al asignar supervisor");
  }
  return data;
}

// Quitar supervisor de un torneo (ADMIN)
export async function apiQuitarSupervisor(torneoId: string, usuarioId: string): Promise<void> {
  const res = await fetchConSesion(`${API_URL}/torneos/${torneoId}/supervisores/${usuarioId}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || "Error al quitar el supervisor");
  }
}

// Listar torneos (grilla paginada)
export async function apiListarTorneos(params?: ListarTorneosParams): Promise<TorneosPageResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.append("page", String(params.page));
  if (params?.limit) query.append("limit", String(params.limit));
  if (params?.busqueda) query.append("busqueda", params.busqueda);
  if (params?.deporteId) query.append("deporteId", params.deporteId);
  if (params?.tipo) query.append("tipo", params.tipo);
  if (params?.soloMisTorneos) query.append("soloMisTorneos", "true");
  if (params?.todos) query.append("todos", "true");

  const qs = query.toString();
  const url = `${API_URL}/torneos${qs ? `?${qs}` : ""}`;

  const res = await fetchConSesion(url, {
    method: "GET",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al obtener los torneos");
  }
  return data;
}

// Obtiene la tabla de posiciones / ranking del torneo
export async function apiListarPosiciones(
  torneoId: string,
  params?: { page?: number; limit?: number; busqueda?: string }
): Promise<StandingPageResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.append("page", String(params.page));
  if (params?.limit) query.append("limit", String(params.limit));
  if (params?.busqueda) query.append("busqueda", params.busqueda);

  const qs = query.toString();
  const url = `${API_URL}/torneos/${torneoId}/posiciones${qs ? `?${qs}` : ""}`;

  const res = await fetchConSesion(url, {
    method: "GET",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al obtener las posiciones");
  }
  return data;
}

// Lista los participantes de un torneo
export async function apiListarParticipantes(
  torneoId: string,
  params?: { page?: number; limit?: number; busqueda?: string }
): Promise<import("./types/torneos").ParticipantesPageResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.append("page", String(params.page));
  if (params?.limit) query.append("limit", String(params.limit));
  if (params?.busqueda) query.append("busqueda", params.busqueda);

  const qs = query.toString();
  const url = `${API_URL}/torneos/${torneoId}/participantes${qs ? `?${qs}` : ""}`;

  const res = await fetchConSesion(url, {
    method: "GET",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al obtener los participantes");
  }
  return data;
}

// Da de baja a un participante del torneo
export async function apiEliminarParticipante(
  torneoId: string,
  usuarioId: string
): Promise<void> {
  const url = `${API_URL}/torneos/${torneoId}/participantes/${usuarioId}`;
  const res = await fetchConSesion(url, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || "Error al dar de baja al participante");
  }
}

// Lista los equipos de un torneo
export async function apiListarEquipos(torneoId: string): Promise<import("./types/torneos").EquipoResponse[]> {
  const url = `${API_URL}/torneos/${torneoId}/equipos`;
  const res = await fetchConSesion(url, {
    method: "GET",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al obtener los equipos");
  }
  return data;
}

// Agrega un nuevo equipo al torneo
export async function apiCrearEquipo(
  torneoId: string,
  payload: import("./types/torneos").CrearEquipoPayload
): Promise<import("./types/torneos").EquipoResponse> {
  const url = `${API_URL}/torneos/${torneoId}/equipos`;
  const res = await fetchConSesion(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al agregar el equipo");
  }
  return data;
}

// Quita un equipo del torneo (ADMIN o SUPERVISOR del torneo). Responde 204 sin cuerpo.
// Si el equipo juega algún partido, el back responde 409 { motivo: "equipo_con_partidos", partidos }.
// Los errores se lanzan como ApiError (status + cuerpo).
export async function apiEliminarEquipo(torneoId: string, equipoId: string): Promise<void> {
  const res = await fetchConSesion(`${API_URL}/torneos/${torneoId}/equipos/${equipoId}`, {
    method: "DELETE",
  });
  if (res.ok) return;
  const data: Record<string, unknown> = await res.json().catch(() => ({}));
  const mensaje = typeof data.message === "string" && data.message ? data.message : "Error al eliminar el equipo";
  throw new ApiError(mensaje, res.status, data);
}

// Obtiene los partidos de una jornada del fixture
export async function apiListarPartidos(
  torneoId: string,
  jornada?: number
): Promise<import("./types/torneos").MatchdayResponse> {
  const url = jornada
    ? `${API_URL}/torneos/${torneoId}/partidos?jornada=${jornada}`
    : `${API_URL}/torneos/${torneoId}/partidos`;
  const res = await fetchConSesion(url, {
    method: "GET",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al obtener los partidos");
  }
  return data;
}

// Crea un partido en una jornada determinada
export async function apiCrearPartido(
  torneoId: string,
  numeroRonda: number,
  payload: import("./types/torneos").CrearPartidoPayload
): Promise<import("./types/torneos").MatchItemResponse> {
  const url = `${API_URL}/torneos/${torneoId}/rondas/${numeroRonda}/partidos`;
  const res = await fetchConSesion(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al crear el partido");
  }
  return data;
}

// Carga o corrige el resultado de un partido (ADMIN o SUPERVISOR)
export async function apiCargarResultado(
  torneoId: string,
  partidoId: string,
  payload: import("./types/torneos").CargarResultadoPayload
): Promise<import("./types/torneos").ResultadoResponse> {
  const url = `${API_URL}/torneos/${torneoId}/partidos/${partidoId}/resultado`;
  const res = await fetchConSesion(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al cargar el resultado");
  }
  return data;
}

// Edita equipos o fecha/hora de un partido pendiente (ADMIN o SUPERVISOR)
export async function apiEditarPartido(
  torneoId: string,
  partidoId: string,
  payload: import("./types/torneos").EditarPartidoPayload
): Promise<import("./types/torneos").MatchItemResponse> {
  const url = `${API_URL}/torneos/${torneoId}/partidos/${partidoId}`;
  const res = await fetchConSesion(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al editar el partido");
  }
  return data;
}

// Obtiene los pronósticos del usuario actual para el torneo
export async function apiListarMisPronosticos(
  torneoId: string,
  jornada?: number
): Promise<import("./types/torneos").MyPredictionsResponse> {
  const url = jornada
    ? `${API_URL}/torneos/${torneoId}/pronosticos/mios?jornada=${jornada}`
    : `${API_URL}/torneos/${torneoId}/pronosticos/mios`;
  const res = await fetchConSesion(url, {
    method: "GET",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al obtener mis pronósticos");
  }
  return data;
}

// Guarda o actualiza un pronóstico individual (JUGADOR o SUPERVISOR)
export async function apiGuardarPronostico(
  torneoId: string,
  partidoId: string,
  payload: import("./types/torneos").UpsertPredictionPayload
): Promise<import("./types/torneos").PredictionItemResponse> {
  const url = `${API_URL}/torneos/${torneoId}/partidos/${partidoId}/pronostico`;
  const res = await fetchConSesion(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al guardar el pronóstico");
  }
  return data;
}

// Elimina un partido pendiente (ADMIN o SUPERVISOR del torneo). Responde 204 sin cuerpo.
// Con pronósticos el back responde 409 { motivo: "con_pronosticos", pronosticos } salvo que se
// mande borrarPronosticos=true. Los errores se lanzan como ApiError (status + cuerpo).
export async function apiEliminarPartido(
  torneoId: string,
  partidoId: string,
  opciones: { borrarPronosticos?: boolean } = {}
): Promise<void> {
  const query = opciones.borrarPronosticos ? "?borrarPronosticos=true" : "";
  const res = await fetchConSesion(`${API_URL}/torneos/${torneoId}/partidos/${partidoId}${query}`, {
    method: "DELETE",
  });
  if (res.ok) return;
  const data: Record<string, unknown> = await res.json().catch(() => ({}));
  const mensaje = typeof data.message === "string" && data.message ? data.message : "Error al eliminar el partido";
  throw new ApiError(mensaje, res.status, data);
}

/** Finaliza el torneo definitivamente (solo organizador o SADMIN). No admite más resultados ni pronósticos. */
export async function apiFinalizarTorneo(torneoId: string): Promise<void> {
  const url = `${API_URL}/torneos/${torneoId}/finalizar`;
  const res = await fetchConSesion(url, {
    method: "PATCH",
    credentials: "include",
  });

  if (!res.ok) {
    const errorData: Record<string, unknown> = await res.json().catch(() => ({}));
    const mensaje =
      typeof errorData.message === "string" && errorData.message
        ? errorData.message
        : "Error al finalizar el torneo";
    throw new ApiError(mensaje, res.status, errorData);
  }
}

/** El jugador autenticado abandona el torneo (solo antes del primer partido jugado). */
export async function apiAbandonarTorneo(torneoId: string): Promise<void> {
  const url = `${API_URL}/torneos/${torneoId}/participantes/me`;
  const res = await fetchConSesion(url, {
    method: "DELETE",
    credentials: "include",
  });

  if (!res.ok) {
    const errorData: Record<string, unknown> = await res.json().catch(() => ({}));
    const mensaje =
      typeof errorData.message === "string" && errorData.message
        ? errorData.message
        : "Error al abandonar el torneo";
    throw new ApiError(mensaje, res.status, errorData);
  }
}
