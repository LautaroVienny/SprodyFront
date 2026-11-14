import { 
  GeoItem, 
  RegistroPayload, 
  LoginPayload, 
  AuthResponse,
  ForgotPasswordPayload,
  ResetPasswordPayload,
  UsuarioResponse
} from "./types/auth"; // 

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

// --- Servicios de Geografía ---

export async function fetchPaises(): Promise<GeoItem[]> {
  const res = await fetch(`${API_URL}/geo/paises`);
  if (!res.ok) throw new Error("Error al obtener los países");
  return res.json();
}

export async function fetchProvincias(paisId: number): Promise<GeoItem[]> {
  const res = await fetch(`${API_URL}/geo/paises/${paisId}/provincias`);
  if (!res.ok) throw new Error("Error al obtener las provincias");
  return res.json();
}

export async function fetchCiudades(paisId: number, provinciaId: number): Promise<GeoItem[]> {
  const res = await fetch(`${API_URL}/geo/paises/${paisId}/provincias/${provinciaId}/ciudades`);
  if (!res.ok) throw new Error("Error al obtener las ciudades");
  return res.json();
}

// --- Servicios de Autenticación ---

export async function apiRegister(payload: RegistroPayload): Promise<AuthResponse> {
  const res = await fetch(`${API_URL}/auth/register`, {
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
  const res = await fetch(`${API_URL}/auth/login`, {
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
  const res = await fetch(`${API_URL}/auth/forgot-password`, {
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
  const res = await fetch(`${API_URL}/auth/reset-password`, {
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
  const res = await fetch(`${API_URL}/auth/me`, {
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
  await fetch(`${API_URL}/auth/logout`, {
    method: "POST",
    credentials: "include", 
  });
}