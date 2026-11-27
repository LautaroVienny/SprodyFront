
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
/** Alias o CBU/CVU (formato BCRA): hasta 22 caracteres. */
export const MAX_LONGITUD_ALIAS = 22;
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

// ---------- Inscripción: costo y alias de transferencia ----------
/** Monto de inscripción: pesos enteros de 1 a 999.999.999 (máx. 9 dígitos). */
export const MAX_DIGITOS_MONTO = 9;

/** Deja solo dígitos, sin ceros adelante y hasta MAX_DIGITOS_MONTO. */
export function sanitizarMonto(valor: string): string {
  return valor.replace(/[^0-9]/g, "").replace(/^0+/, "").slice(0, MAX_DIGITOS_MONTO);
}

/** Alias (6 a 20 letras, números, punto o guion) o CBU/CVU de 22 dígitos. Idéntica al back. */
export const ALIAS_TRANSFERENCIA_REGEX = /^(?:[A-Za-z0-9.-]{6,20}|[0-9]{22})$/;

/** Mensaje de error del alias de transferencia, o "" si es válido (se recortan los extremos). */
export function errorAliasTransferencia(valor: string): string {
  const limpio = valor.trim();
  if (!limpio) return "Ingresá el alias o CBU/CVU.";
  if (!ALIAS_TRANSFERENCIA_REGEX.test(limpio)) {
    return "Usá un alias de 6 a 20 letras, números, punto o guion, o un CBU/CVU de 22 dígitos.";
  }
  return "";
}

/** Formatea el costo de inscripción: número → "$5.000"; null → "Gratis". */
export function formatearCostoInscripcion(costo: number | null): string {
  return costo === null ? "Gratis" : `$${costo.toLocaleString("es-AR")}`;
}

/** Errores por campo de un 400 del back (`ApiError.datos.errors[{ field, message }]`). */
export function erroresPorCampo(err: unknown): Record<string, string> {
  const datos = (err as { datos?: { errors?: unknown } } | null)?.datos;
  const lista: unknown[] = Array.isArray(datos?.errors) ? datos.errors : [];
  const resultado: Record<string, string> = {};
  for (const item of lista) {
    const e = item as { field?: unknown; message?: unknown };
    if (typeof e.field === "string" && typeof e.message === "string" && !resultado[e.field]) {
      resultado[e.field] = e.message;
    }
  }
  return resultado;
}
