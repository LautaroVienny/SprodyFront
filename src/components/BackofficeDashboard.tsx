"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { TORNEOS } from "@/data/torneos";

const partidosPendientes = TORNEOS.flatMap((t) =>
  t.partidosPendientes.map((p) => ({ torneoId: t.id, torneoNombre: t.nombre, ...p }))
);

export default function BackofficeDashboard() {
  const router = useRouter();
  const torneosActivos = TORNEOS.filter((t) => t.estado === "En curso").length;

  function irATorneo(id: string) {
    router.push(`/backoffice/torneos/${id}`);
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

      <div className="bo-cta-row">
        <Link href="/backoffice/torneos/nuevo" className="btn btn-dark">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="bo-plus-ic">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Crear torneo
        </Link>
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
                      href={`/backoffice/torneos/${p.torneoId}`}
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
                <th>Estado</th>
                <th>Jugadores</th>
              </tr>
            </thead>
            <tbody>
              {TORNEOS.map((t) => (
                <tr key={t.id} className="bo-row-clickable" onClick={() => irATorneo(t.id)}>
                  <td>{t.nombre}</td>
                  <td>{t.deporte}</td>
                  <td>
                    <span className={`bo-pill${t.estado === "En curso" ? " bo-pill-lima" : ""}`}>
                      {t.estado}
                    </span>
                  </td>
                  <td>{t.jugadores}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}