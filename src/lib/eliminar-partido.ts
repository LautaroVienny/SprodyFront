"use client";

// Eliminar un partido del fixture (DELETE /torneos/:torneoId/partidos/:partidoId).
// Lo usan el backoffice (TorneoDetalle) y el supervisor (TorneoDetalleSupervisor + FixtureTorneo).
//
// Flujo: una confirmación; si el back responde 409 con motivo "con_pronosticos", una segunda
// confirmación con la cantidad y reintento con borrarPronosticos=true. Los 409 se distinguen por
// `motivo`, nunca por el texto. Éxito: 204 sin cuerpo. Sin actualización optimista: el partido se
// quita recién después del 204.

import { useRef, useState } from "react";
import type { Fecha, PartidoFixture } from "@/data/torneos";
import { ApiError, apiEliminarPartido } from "@/lib/api";
import type { MotivoConflictoPartido } from "@/lib/types/torneos";
import { mensajeDeError, useConfirm, useToast } from "@/components/feedback/FeedbackProvider";

/** Los partidos del back tienen UUID; los creados solo en memoria (p. ej. `partido-<timestamp>`), no. */
export function esIdDePartidoReal(partidoId: string): boolean {
  return /^[0-9a-fA-F-]{36}$/.test(partidoId);
}

/**
 * Quita un partido del fixture en memoria. Si su fecha queda vacía (y no es la 1) la saca, igual que
 * el front oculta las jornadas sin partidos al cargar el fixture.
 */
export function quitarPartidoDelFixture(fixture: Fecha[], partidoId: string): Fecha[] {
  return fixture
    .map((f) => {
      const partidos = f.partidos.filter((p) => p.id !== partidoId);
      return { fecha: { ...f, partidos }, quedoVacia: partidos.length === 0 && f.partidos.length > 0 };
    })
    .filter(({ fecha, quedoVacia }) => !quedoVacia || fecha.numero === 1)
    .map(({ fecha }) => fecha);
}

/** Cuántos partidos quedan en la fecha si se quita ese partido. */
export function partidosRestantesEnFecha(fixture: Fecha[], numeroFecha: number, partidoId: string): number {
  return fixture.find((f) => f.numero === numeroFecha)?.partidos.filter((p) => p.id !== partidoId).length ?? 0;
}

type Opciones = {
  torneoId: string;
  /** "Local vs Visitante", para los textos de confirmación. */
  nombrePartido: (p: PartidoFixture) => string;
  /**
   * El partido ya no existe (204, o 404 porque otro gestor lo borró): quitarlo y recargar el fixture.
   * `soloLocal` es true para los partidos que nunca estuvieron en el back (no se llamó a la API).
   */
  onEliminado: (p: PartidoFixture, numeroFecha: number, soloLocal: boolean) => void;
  /** 409 partido_jugado: alguien cargó el resultado mientras tanto; recargar esa fecha. */
  onRecargarFecha: (numeroFecha: number) => void;
  /** 409 torneo_finalizado: marcar el torneo como finalizado para ocultar los botones de gestión. */
  onTorneoFinalizado: () => void;
};

function motivoDe(err: unknown): MotivoConflictoPartido | null {
  if (!(err instanceof ApiError) || err.status !== 409) return null;
  const motivo = err.datos.motivo;
  return motivo === "con_pronosticos" || motivo === "partido_jugado" || motivo === "torneo_finalizado"
    ? motivo
    : null;
}

export function useEliminarPartido({
  torneoId,
  nombrePartido,
  onEliminado,
  onRecargarFecha,
  onTorneoFinalizado,
}: Opciones) {
  const confirmar = useConfirm();
  const toast = useToast();
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  // Candado síncrono: el estado `eliminandoId` del cierre puede estar viejo (dos clics antes de
  // re-renderizar, o un clic en otro partido mientras se espera la confirmación). Abarca desde la
  // primera confirmación hasta la respuesta, así nunca salen dos DELETE en paralelo.
  const enCurso = useRef(false);

  function manejarError(err: unknown, p: PartidoFixture, numeroFecha: number) {
    const motivo = motivoDe(err);
    if (motivo === "partido_jugado") {
      toast.error(mensajeDeError(err, "No se puede eliminar un partido ya jugado"));
      onRecargarFecha(numeroFecha);
      return;
    }
    if (motivo === "torneo_finalizado") {
      toast.error(mensajeDeError(err, "El torneo ya finalizó"));
      onTorneoFinalizado();
      return;
    }
    if (err instanceof ApiError) {
      if (err.status === 404) {
        toast.info("El partido ya no existe");
        onEliminado(p, numeroFecha, false);
        return;
      }
      if (err.status === 401) {
        toast.error("Tu sesión venció. Volvé a iniciar sesión.");
        return;
      }
      if (err.status === 429) {
        toast.error("Hiciste demasiados cambios seguidos. Esperá un minuto y probá de nuevo.");
        return;
      }
    }
    // 403 (mensaje del back), otros 409, 400 (bug del front), 5xx o error de red.
    toast.error(mensajeDeError(err, "No se pudo eliminar el partido"));
  }

  async function eliminarPartido(p: PartidoFixture, numeroFecha: number) {
    if (enCurso.current) return;
    enCurso.current = true;
    try {
      await eliminarConConfirmacion(p, numeroFecha);
    } finally {
      enCurso.current = false;
    }
  }

  async function eliminarConConfirmacion(p: PartidoFixture, numeroFecha: number) {
    const nombre = nombrePartido(p);
    const ok = await confirmar({
      titulo: "¿Eliminar partido?",
      mensaje: `${nombre} (Fecha ${numeroFecha}). No se puede deshacer.`,
      textoConfirmar: "Eliminar",
      peligroso: true,
    });
    if (!ok) return;

    if (!esIdDePartidoReal(p.id)) {
      // Partido de prueba que solo vive en memoria: no hay nada que borrar en el back.
      onEliminado(p, numeroFecha, true);
      toast.exito("Partido eliminado");
      return;
    }

    setEliminandoId(p.id);
    try {
      try {
        await apiEliminarPartido(torneoId, p.id);
      } catch (err) {
        if (motivoDe(err) !== "con_pronosticos") throw err;
        const n = Number((err as ApiError).datos.pronosticos) || 0;
        const seguir = await confirmar({
          titulo: `Este partido tiene ${n} ${n === 1 ? "pronóstico" : "pronósticos"}`,
          mensaje:
            "Si lo eliminás, se borran los pronósticos que cargaron los jugadores y se recalcula la tabla de posiciones. No se puede deshacer.",
          textoConfirmar: "Eliminar igual",
          peligroso: true,
        });
        if (!seguir) return;
        await apiEliminarPartido(torneoId, p.id, { borrarPronosticos: true });
      }
      toast.exito("Partido eliminado");
      onEliminado(p, numeroFecha, false);
    } catch (err) {
      manejarError(err, p, numeroFecha);
    } finally {
      setEliminandoId(null);
    }
  }

  return { eliminarPartido, eliminandoId };
}
