

export const CLAVE_SESION = "sprody.sesion";
export const EVENTO_SESION = "sprody:sesion-cambio";

// Guardado únicamente en memoria volátil de JS
let sesionEnMemoria: string | null = null;

export function leerSesionCruda(): string | null {
  return sesionEnMemoria;
}

/** Guarda la copia de sesión en memoria volátil para pintar la UI. */
export function escribirSesionCruda(valor: string) {
  sesionEnMemoria = valor;
  if (typeof window !== "undefined") {
    // Aseguramos que localStorage esté limpio
    try {
      window.localStorage.removeItem(CLAVE_SESION);
    } catch {}
    window.dispatchEvent(new Event(EVENTO_SESION));
  }
}

/** Borra la copia en memoria y limpia cualquier residuo en storage. */
export function borrarSesionLocal() {
  sesionEnMemoria = null;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(CLAVE_SESION);
      // Limpiamos cualquier residuo de torneos/mocks de localStorage y sessionStorage
      const clavesABorrar: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith("torneo_") || k.startsWith("sprody."))) {
          clavesABorrar.push(k);
        }
      }
      clavesABorrar.forEach((k) => window.localStorage.removeItem(k));
      window.sessionStorage.clear();
    } catch {
      // Nada para limpiar si el storage no está disponible.
    }
    window.dispatchEvent(new Event(EVENTO_SESION));
  }
}
