import { 
  GeoItem, 
  RegistroPayload, 
  LoginPayload, 
  AuthResponse 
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