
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

// ---------- Reglas y sanitización para Torneos y Textos ----------
export const MAX_LONGITUD_NOMBRE_TORNEO = 80;
export const MAX_LONGITUD_NOMBRE_EQUIPO = 80;
export const MAX_LONGITUD_NOMBRE_DEPORTE = 50;
export const MAX_LONGITUD_BUSQUEDA = 100;
export const MAX_LONGITUD_CIUDAD = 60;
export const MAX_LONGITUD_DIRECCION = 120;
export const MAX_LONGITUD_ALIAS = 50;
export const MAX_LONGITUD_COSTO = 30;
export const MAX_LONGITUD_POZO = 40;

/** Sanitiza entradas numéricas de marcadores/predicciones (solo dígitos, hasta maxDigitos). */
export function sanitizarMarcador(valor: string, maxDigitos: number = 3): string {
  return valor.replace(/\D/g, "").slice(0, maxDigitos);
}

/**
 * Sanitiza un string:
 * - Recorta espacios a los extremos
 * - Colapsa múltiples espacios internos a uno solo
 * - Elimina caracteres de control peligrosos o saltos de línea inesperados
 * - Trunca a la longitud máxima especificada si se proporciona
 */
export function sanitizarTexto(valor: string, maxLongitud?: number): string {
  if (!valor) return "";
  // Quitar caracteres invisibles/control excepto espacios básicos
  let limpio = valor.replace(/[\u0000-\u001F\u007F-\u009F]/g, "").replace(/\s+/g, " ").trim();
  if (maxLongitud !== undefined && maxLongitud > 0) {
    limpio = limpio.slice(0, maxLongitud);
  }
  return limpio;
}
