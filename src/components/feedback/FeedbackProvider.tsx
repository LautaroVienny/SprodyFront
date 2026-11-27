"use client";

// Feedback de la app en un solo lugar: toasts y diálogos de confirmación.
//
// Reglas de uso (ver README "Feedback al usuario"):
// - Nunca usar window.alert / window.confirm / window.prompt (lo bloquea ESLint).
// - Resultado de una acción que ya terminó (guardado, error de red al guardar): toast.
//     const toast = useToast();  toast.exito("Equipo creado");  toast.error(mensajeDeError(err));
// - Error mientras un modal o formulario sigue abierto: <MensajeError> dentro del modal,
//   para que el usuario corrija sin perder lo que cargó.
// - Pedir confirmación antes de algo destructivo: const confirmar = useConfirm();
//     if (!(await confirmar({ titulo: "...", mensaje: "...", peligroso: true }))) return;

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export type TipoToast = "exito" | "error" | "info";

type Toast = { id: number; tipo: TipoToast; mensaje: string; duracionMs: number };

export type ToastApi = {
  mostrar: (mensaje: string, tipo?: TipoToast, duracionMs?: number) => void;
  exito: (mensaje: string) => void;
  error: (mensaje: string) => void;
  info: (mensaje: string) => void;
};

export type OpcionesConfirmacion = {
  titulo: string;
  mensaje?: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  /** Pinta el botón de confirmar como acción destructiva. */
  peligroso?: boolean;
};

type ConfirmacionPendiente = OpcionesConfirmacion & { resolver: (ok: boolean) => void };

const DURACION_MS: Record<TipoToast, number> = { exito: 3000, info: 3500, error: 5000 };
const MAX_TOASTS = 4;
const ICONOS: Record<TipoToast, string> = { exito: "✓", error: "!", info: "i" };

const ToastContext = createContext<ToastApi | null>(null);
const ConfirmContext = createContext<((opciones: OpcionesConfirmacion) => Promise<boolean>) | null>(null);

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmacion, setConfirmacion] = useState<ConfirmacionPendiente | null>(null);
  const siguienteId = useRef(0);

  const cerrarToast = useCallback((id: number) => {
    setToasts((lista) => lista.filter((t) => t.id !== id));
  }, []);

  const mostrar = useCallback(
    (mensaje: string, tipo: TipoToast = "info", duracionMs?: number) => {
      const id = ++siguienteId.current;
      const duracion = duracionMs ?? DURACION_MS[tipo];
      setToasts((lista) => [...lista, { id, tipo, mensaje, duracionMs: duracion }].slice(-MAX_TOASTS));
    },
    []
  );

  const toastApi = useMemo<ToastApi>(
    () => ({
      mostrar,
      exito: (m) => mostrar(m, "exito"),
      error: (m) => mostrar(m, "error"),
      info: (m) => mostrar(m, "info"),
    }),
    [mostrar]
  );

  const confirmar = useCallback(
    (opciones: OpcionesConfirmacion) =>
      new Promise<boolean>((resolver) => {
        // Si ya había una confirmación abierta, se la da por cancelada: si no, su promesa
        // quedaría colgada para siempre (y quien la esperaba, bloqueado).
        setConfirmacion((actual) => {
          actual?.resolver(false);
          return { ...opciones, resolver };
        });
      }),
    []
  );

  const responder = useCallback((ok: boolean) => {
    setConfirmacion((actual) => {
      actual?.resolver(ok);
      return null;
    });
  }, []);

  return (
    <ToastContext.Provider value={toastApi}>
      <ConfirmContext.Provider value={confirmar}>
        {children}

        {/* Cada toast es su propia región viva (role status/alert): el contenedor no repite aria-live. */}
        <section className="bo-toast-stack" aria-label="Avisos">
          {toasts.map((t) => (
            <ToastItem key={t.id} toast={t} onCerrar={() => cerrarToast(t.id)} />
          ))}
        </section>

        {confirmacion && <DialogoConfirmacion opciones={confirmacion} onResponder={responder} />}
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

/** Toast que se cierra solo; el tiempo se pausa mientras tiene el mouse o el foco encima. */
function ToastItem({ toast, onCerrar }: { toast: Toast; onCerrar: () => void }) {
  const [pausado, setPausado] = useState(false);
  const restante = useRef(toast.duracionMs);

  useEffect(() => {
    if (pausado) return;
    const inicio = Date.now();
    const timer = window.setTimeout(onCerrar, restante.current);
    return () => {
      window.clearTimeout(timer);
      restante.current -= Date.now() - inicio;
    };
  }, [pausado, onCerrar]);

  return (
    <div
      className={`bo-toast bo-toast-${toast.tipo}`}
      role={toast.tipo === "error" ? "alert" : "status"}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      <span className="bo-toast-icon" aria-hidden="true">
        {ICONOS[toast.tipo]}
      </span>
      <span className="bo-toast-texto">{toast.mensaje}</span>
      <button type="button" className="bo-toast-cerrar" aria-label="Cerrar aviso" onClick={onCerrar}>
        ×
      </button>
    </div>
  );
}

const SELECTOR_ENFOCABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Diálogo de confirmación: retiene el foco, cierra con Escape y devuelve el foco al cerrar. */
function DialogoConfirmacion({
  opciones,
  onResponder,
}: {
  opciones: OpcionesConfirmacion;
  onResponder: (ok: boolean) => void;
}) {
  const tarjeta = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    function alTeclear(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onResponder(false);
        return;
      }
      if (e.key !== "Tab" || !tarjeta.current) return;
      const enfocables = Array.from(tarjeta.current.querySelectorAll<HTMLElement>(SELECTOR_ENFOCABLE));
      if (enfocables.length === 0) return;
      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    }
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      previo?.focus();
    };
  }, [onResponder]);

  return (
    <div className="modal-overlay" onClick={() => onResponder(false)}>
      <div
        ref={tarjeta}
        className="modal-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirmacion-titulo"
        aria-describedby={opciones.mensaje ? "confirmacion-mensaje" : undefined}
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 440 }}
      >
        <h3 id="confirmacion-titulo">{opciones.titulo}</h3>
        {opciones.mensaje && <p id="confirmacion-mensaje">{opciones.mensaje}</p>}
        <div className="bo-modal-actions">
          <button
            type="button"
            className={`btn btn-block ${opciones.peligroso ? "btn-danger" : "btn-dark"}`}
            autoFocus
            onClick={() => onResponder(true)}
          >
            {opciones.textoConfirmar ?? "Confirmar"}
          </button>
          <button type="button" className="btn btn-outline-dark btn-block" onClick={() => onResponder(false)}>
            {opciones.textoCancelar ?? "Cancelar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast tiene que usarse dentro de <FeedbackProvider>");
  return ctx;
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm tiene que usarse dentro de <FeedbackProvider>");
  return ctx;
}

/** Texto para mostrar a partir de un error desconocido (catch). */
export function mensajeDeError(err: unknown, porDefecto = "Ocurrió un error. Probá de nuevo."): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err) return err;
  return porDefecto;
}

/**
 * Error de un modal: se limpia solo cada vez que cambia lo que está abierto (otro item, o se
 * cerró con null), así nunca queda un error viejo al volver a abrirlo.
 *   const [errorEliminar, setErrorEliminar] = useErrorModal(torneoAEliminar);
 *   ... catch (err) { setErrorEliminar(mensajeDeError(err)); }
 *   <MensajeError mensaje={errorEliminar} />
 */
export function useErrorModal(abierto: unknown): [string | null, (mensaje: string | null) => void] {
  const [error, setError] = useState<string | null>(null);
  const [anterior, setAnterior] = useState(abierto);
  if (anterior !== abierto) {
    setAnterior(abierto);
    setError(null);
  }
  return [error, setError];
}

/** Error dentro de un modal o formulario abierto. No renderiza nada si no hay mensaje. */
export function MensajeError({ mensaje }: { mensaje?: string | null }) {
  if (!mensaje) return null;
  return (
    <div className="bo-inline-error" role="alert">
      {mensaje}
    </div>
  );
}
