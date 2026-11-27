// Tipos para el catálogo geográfico
export interface GeoItem {
  id: number;
  nombre: string;
}

// Datos necesarios para registrarse
export interface RegistroPayload {
  nombre: string;
  apellido: string;
  email: string;
  paisId: number;
  provinciaId: number;
  ciudadId: number;
  fechaNacimiento: string; // Formato YYYY-MM-DD
  contrasena: string;
  confirmarContrasena: string;
}

// Datos necesarios para login
export interface LoginPayload {
  email: string;
  contrasena: string;
}

// Usuario devuelto por el backend
export interface UsuarioResponse {
  id: string;
  nombre: string;
  apellido: string | null;
  email: string;
  fechaNacimiento: string | null;
  paisId: number | null;
  provinciaId: number | null;
  ciudadId: number | null;
  roles: string[]; // ["JUGADOR"], ["ADMIN"], etc.
  mustChangePassword: boolean;
}

// Respuesta completa de Login y Registro
export interface AuthResponse {
  accessToken: string;
  user: UsuarioResponse;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  contrasena: string;
  confirmarContrasena: string;
}

export interface ChangePasswordPayload {
  contrasenaActual: string;
  contrasenaNueva: string;
}

export interface UpdateProfilePayload {
  nombre?: string;
  apellido?: string;
  fechaNacimiento?: string;
  paisId?: number;
  provinciaId?: number;
  ciudadId?: number;
}
// --- Buscador de usuarios (GET /usuarios, solo ADMIN/SADMIN) ---
export interface UsuarioBusquedaItem {
  id: string;
  nombre: string;
  apellido: string | null;
  /** ADMIN solo lo recibe si buscó el email completo; si no, null. */
  email: string | null;
}

export interface UsuariosBusquedaResponse {
  items: UsuarioBusquedaItem[];
  limit: number;
  hayMas: boolean;
}
