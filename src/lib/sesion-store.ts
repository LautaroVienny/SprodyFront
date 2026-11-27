// Estado local de la sesión, compartido por todas las pestañas del mismo navegador.
//
// La sesión real son las cookies httpOnly del back (sprody_access / sprody_refresh), que el
// navegador ya comparte entre pestañas y que una ventana de incógnito no ve. Acá solo se guarda
// una copia de "quién está logueado" para pintar la UI: vive en localStorage (compartido entre
// pestañas, aislado del incógnito) y siempre se confirma contra GET /auth/me al abrir la pestaña.
// Este módulo no importa nada de la app para que lo puedan usar api.ts y sesion.ts sin ciclos.

export const CLAVE_SESION = "sprody.sesion";
export const EVENTO_SESION = "sprody:sesion-cambio";

export function leerSesionCruda(): string | null {
  try {
    return window.localStorage.getItem(CLAVE_SESION);
  } catch {
    return null;
  }
}

/** Guarda la copia local. Otras pestañas se enteran por el evento "storage". */
export function escribirSesionCruda(valor: string) {
  try {
    if (window.localStorage.getItem(CLAVE_SESION) !== valor) {
      window.localStorage.setItem(CLAVE_SESION, valor);
    }
  } catch {
    // Si el navegador bloquea el storage, la sesión sigue viva en las cookies.
  }
  window.dispatchEvent(new Event(EVENTO_SESION));
}

/** Borra la copia local. Otras pestañas se enteran por el evento "storage" y van a /login. */
export function borrarSesionLocal() {
  try {
    window.localStorage.removeItem(CLAVE_SESION);
    // Limpieza de la versión anterior, que guardaba la sesión por pestaña.
    window.sessionStorage.removeItem(CLAVE_SESION);
  } catch {
    // Nada para limpiar si el storage no está disponible.
  }
  window.dispatchEvent(new Event(EVENTO_SESION));
}
