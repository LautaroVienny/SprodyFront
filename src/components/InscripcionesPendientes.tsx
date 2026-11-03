"use client";

import { useState } from "react";
import { inscripcionesPendientes, type Inscripcion } from "@/data/inscripciones";

// Tarjeta del admin con los jugadores que se inscribieron a un torneo y están
// pendientes de pago. El admin confirma el pago y los acepta o los rechaza.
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

  function quitar(id: string) {
    setPendientes((prev) => prev.filter((i) => i.id !== id));
  }

  function aceptar(i: Inscripcion) {
    // TODO: conectar con el backend real: marcar la inscripción como aceptada.
    onAceptar?.({ ...i, estado: "Aceptada" });
    quitar(i.id);
  }

  function rechazar(i: Inscripcion) {
    const ok = window.confirm(
      `¿Rechazar la inscripción de ${i.nombre} ${i.apellido}? Se va a quitar de la lista de pendientes.`
    );
    if (!ok) return;
    // TODO: conectar con el backend real: marcar como rechazada (y avisar / devolver el pago si corresponde).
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