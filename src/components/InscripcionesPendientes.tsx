"use client";

import { useEffect, useState } from "react";
import { apiListarSolicitudes, apiAceptarSolicitud, apiRechazarSolicitud } from "@/lib/api";
import { inscripcionesPendientes, type Inscripcion } from "@/data/inscripciones";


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
  useEffect(() => {
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(torneoId);
    if (esUUID) {
      setCargando(true);
      apiListarSolicitudes(torneoId, "pendiente")
        .then((solicitudes) => {
          const mapeadas: Inscripcion[] = solicitudes.map((s) => ({
            id: s.id,
            torneoId: s.torneoId,
            jugadorId: s.usuarioId,
            nombre: s.usuario?.nombre || "Usuario",
            apellido: s.usuario?.apellido || s.usuarioId.slice(0, 6),
            fechaInscripcion: new Date(s.solicitadaEn).toLocaleDateString("es-AR"),
            estado: "Pendiente",
          }));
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
      } catch (err: any) {
        alert(err.message || "Error al aceptar solicitud");
        return;
      }
    }
    onAceptar?.({ ...i, estado: "Aceptada" });
    quitar(i.id);
  }
  async function rechazar(i: Inscripcion) {
    const ok = window.confirm(
      `¿Rechazar la inscripción de ${i.nombre} ${i.apellido}? Se va a quitar de la lista de pendientes.`
    );
    if (!ok) return;
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(i.id);
    if (esUUID) {
      try {
        await apiRechazarSolicitud(i.id);
      } catch (err: any) {
        alert(err.message || "Error al rechazar solicitud");
        return;
      }
    }
    onRechazar?.({ ...i, estado: "Rechazada" });
    quitar(i.id);
  }

  return (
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
                    <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => rechazar(i)}>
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
  );
}