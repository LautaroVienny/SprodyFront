"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { torneosDeSupervisor, useAccesoSupervisor } from "@/lib/supervisor";
import { pillClase, pillVisibilidad } from "@/lib/estado-torneo";


export default function SupervisorDashboard() {
  const router = useRouter();
  const acceso = useAccesoSupervisor();

  if (acceso.estado !== "ok") return null;

  const misTorneos = torneosDeSupervisor(acceso.supervisor);
  const torneosActivos = misTorneos.filter((t) => t.estado === "En curso").length;
  const partidosPendientes = misTorneos.flatMap((t) =>
    t.partidosPendientes.map((p) => ({ torneoId: t.id, torneoNombre: t.nombre, ...p }))
  );

  function irATorneo(id: string, tab?: string) {
    router.push(tab ? `/supervisor/torneos/${id}?tab=${tab}` : `/supervisor/torneos/${id}`);
  }

  return (
    <>
      <div className="bo-kpi-row">
        <div className="bo-kpi">
          <span className="bo-kpi-number">{torneosActivos}</span>
          <span className="bo-kpi-label">Torneos activos</span>
        </div>
        <div className="bo-kpi">
          <span className="bo-kpi-number">{partidosPendientes.length}</span>
          <span className="bo-kpi-label">Partidos sin resultado cargado</span>
        </div>
      </div>

      <section className="bo-card">
        <h2>Partidos pendientes de cargar</h2>
        <div className="bo-table-wrap">
          <table className="bo-table">
            <thead>
              <tr>
                <th>Torneo</th>
                <th>Partido</th>
                <th>Fecha</th>
                <th aria-hidden="true"></th>
              </tr>
            </thead>
            <tbody>
              {partidosPendientes.map((p, i) => (
                <tr key={i} className="bo-row-clickable" onClick={() => irATorneo(p.torneoId)}>
                  <td>{p.torneoNombre}</td>
                  <td>{p.partido}</td>
                  <td>{p.fecha}</td>
                  <td className="bo-table-action">
                    <Link
                      href={`/supervisor/torneos/${p.torneoId}?tab=resultados`}
                      className="btn btn-dark btn-sm"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Cargar resultado
                    </Link>
                  </td>
                </tr>
              ))}
              {partidosPendientes.length === 0 && (
                <tr>
                  <td colSpan={4} className="bo-table-empty">
                    No hay partidos pendientes de cargar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bo-card">
        <h2>Mis torneos</h2>
        <div className="bo-table-wrap">
          <table className="bo-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Deporte</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Jugadores</th>
              </tr>
            </thead>
            <tbody>
              {misTorneos.map((t) => {
                const vis = pillVisibilidad(t.publico);
                return (
                  <tr key={t.id} className="bo-row-clickable" onClick={() => irATorneo(t.id)}>
                    <td>{t.nombre}</td>
                    <td>{t.deporte}</td>
                    <td>
                      <span className={vis.clase}>{vis.texto}</span>
                    </td>
                    <td>
                      <span className={pillClase(t.estado)}>{t.estado}</span>
                    </td>
                    <td>{t.jugadores}</td>
                  </tr>
                );
              })}
              {misTorneos.length === 0 && (
                <tr>
                  <td colSpan={5} className="bo-table-empty">
                    Todavía no tenés torneos asignados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}