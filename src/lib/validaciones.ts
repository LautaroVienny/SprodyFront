// Reglas de validación compartidas (externalizadas para no repetir números
// "mágicos" en cada formulario). Cuando exista el backend, estas mismas reglas
// se tienen que validar también del lado del servidor.

export const LONGITUD_MINIMA_PASSWORD = 8;
export const LONGITUD_MAXIMA_PASSWORD = 72;
export const LONGITUD_MAXIMA_EMAIL = 254;
export const LONGITUD_CODIGO_RECUPERACION = 6;
export const MAX_INTENTOS_CODIGO = 5;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailValido(email: string): boolean {
  return email.length <= LONGITUD_MAXIMA_EMAIL && EMAIL_REGEX.test(email);
}

/** Devuelve el mensaje de error de una contraseña nueva, o "" si está bien. */
export function errorPasswordNueva(password: string): string {
  if (!password) return "Es obligatorio";
  if (password.length < LONGITUD_MINIMA_PASSWORD) {
    return `Tiene que tener al menos ${LONGITUD_MINIMA_PASSWORD} caracteres`;
  }
  if (password.length > LONGITUD_MAXIMA_PASSWORD) {
    return `Tiene que tener como máximo ${LONGITUD_MAXIMA_PASSWORD} caracteres`;
  }
  return "";
}

export function limpiarCodigo(valor: string): string {
  return valor.replace(/\D/g, "").slice(0, LONGITUD_CODIGO_RECUPERACION);
}