"use client";

import { useEffect, useState } from "react";
import { apiListarSolicitudes, apiAceptarSolicitud, apiRechazarSolicitud } from "@/lib/api";
import { inscripcionesPendientes, type Inscripcion } from "@/data/inscripciones";
import { MensajeError, mensajeDeError, useErrorModal, useToast } from "@/components/feedback/FeedbackProvider";


export default function InscripcionesPendientes({
  torneoId,
  onAceptar,
  onRechazar,
}: {
  torneoId: string;
  /** Se llama al aceptar: acá se suma el jugador a la lista de participantes. */
  onAceptar?: (inscripcion: Inscripcion) => void;
  /** Se llama al rechazar (por si hay que avisarle al jugador). */
  onRechazar?: (inscripcion: Inscripcion) => void;
}) {
  const [pendientes, setPendientes] = useState<Inscripcion[]>(() => inscripcionesPendientes(torneoId));
  const [cargando, setCargando] = useState(false);
  const [solicitudARechazar, setSolicitudARechazar] = useState<Inscripcion | null>(null);
  const [errorRechazo, setErrorRechazo] = useErrorModal(solicitudARechazar);
  const toast = useToast();
  const [rechazando, setRechazando] = useState(false);

  useEffect(() => {
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(torneoId);
    if (esUUID) {
      setCargando(true);
      apiListarSolicitudes(torneoId, "pendiente")
        .then((solicitudes) => {
          const mapeadas: Inscripcion[] = solicitudes.map((s) => {
            const persona = s.solicitante || s.usuario;
            return {
              id: s.id,
              torneoId: s.torneoId,
              jugadorId: s.usuarioId,
              nombre: persona?.nombre || "Usuario",
              apellido: persona?.apellido ?? "",
              fechaInscripcion: new Date(s.solicitadaEn).toLocaleDateString("es-AR"),
              estado: "Pendiente",
            };
          });
          setPendientes(mapeadas);
        })
        .catch((err) => console.error("Error al cargar solicitudes:", err))
        .finally(() => setCargando(false));
    }
  }, [torneoId]);

  function quitar(id: string) {
    setPendientes((prev) => prev.filter((i) => i.id !== id));
  }

  async function aceptar(i: Inscripcion) {
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(i.id);
    if (esUUID) {
      try {
        await apiAceptarSolicitud(i.id);
      } catch (err: unknown) {
        toast.error(mensajeDeError(err, "Error al aceptar solicitud"));
        return;
      }
    }
    onAceptar?.({ ...i, estado: "Aceptada" });
    quitar(i.id);
  }

  async function confirmarRechazo() {
    if (!solicitudARechazar) return;
    const i = solicitudARechazar;
    setRechazando(true);

    const esUUID = /^[0-9a-fA-F-]{36}$/.test(i.id);
    if (esUUID) {
      try {
        await apiRechazarSolicitud(i.id);
      } catch (err: unknown) {
        setErrorRechazo(mensajeDeError(err, "Error al rechazar solicitud"));
        setRechazando(false);
        return;
      }
    }
    onRechazar?.({ ...i, estado: "Rechazada" });
    quitar(i.id);
    setSolicitudARechazar(null);
    setRechazando(false);
  }

  return (
    <>
      <section className="bo-card">
        <div className="bo-card-head">
          <h2>Inscripciones pendientes ({pendientes.length})</h2>
        </div>
        <p className="bo-help-note">
          Aceptá solo a quienes ya hayan pagado la inscripción. Los que rechaces no van a participar del torneo.
        </p>

        <div className="bo-table-wrap">
          <table className="bo-table">
            <thead>
              <tr>
                <th>Jugador</th>
                <th>Inscripto el</th>
                <th>Estado</th>
                <th aria-hidden="true"></th>
              </tr>
            </thead>
            <tbody>
              {pendientes.map((i) => (
                <tr key={i.id}>
                  <td>
                    {i.nombre} {i.apellido}
                  </td>
                  <td>{i.fechaInscripcion}</td>
                  <td>
                    <span className="bo-pill bo-pill-pendiente">Pendiente</span>
                  </td>
                  <td className="bo-table-action">
                    <div className="bo-inscripcion-acciones">
                      <button type="button" className="btn btn-lime btn-sm" onClick={() => aceptar(i)}>
                        Aceptar
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-dark btn-sm"
                        onClick={() => setSolicitudARechazar(i)}
                      >
                        Rechazar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {pendientes.length === 0 && (
                <tr>
                  <td colSpan={4} className="bo-table-empty">
                    No hay inscripciones pendientes.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Pop-up estándar de confirmación al rechazar */}
      {solicitudARechazar && (
        <div className="modal-overlay" onClick={() => setSolicitudARechazar(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Rechazar inscripción"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setSolicitudARechazar(null)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <h3>¿Rechazar inscripción?</h3>
            <p>
              Estás por rechazar la inscripción de{" "}
              <strong>
                {solicitudARechazar.nombre} {solicitudARechazar.apellido}
              </strong>
              . Se quitará de la lista de pendientes y no formará parte de este torneo.
            </p>
            <MensajeError mensaje={errorRechazo} />
            <div className="modal-form-actions">
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => setSolicitudARechazar(null)}
                disabled={rechazando}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmarRechazo}
                disabled={rechazando}
              >
                {rechazando ? "Rechazando..." : "Rechazar inscripción"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}