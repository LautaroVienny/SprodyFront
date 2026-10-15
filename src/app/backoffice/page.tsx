import type { Metadata } from "next";
import Link from "next/link";
import BackofficeHeader from "@/components/BackofficeHeader";

export const metadata: Metadata = {
  title: "Dashboard · Backoffice Sprody",
  description: "Resumen de torneos, partidos pendientes y accesos rápidos del organizador.",
};

const partidosPendientes = [
  {
    torneo: "Torneo Inicial Baradero 2026",
    partido: "La Catedral vs La Estación",
    fecha: "Sáb 17 · 14:00",
  },
  {
    torneo: "Torneo Inicial Baradero 2026",
    partido: "Boca Juniors vs River Plate",
    fecha: "Sáb 17 · 18:00",
  },
  {
    torneo: "Torneo Inicial Baradero 2026",
    partido: "Aston Birra vs Lanús",
    fecha: "Dom 18 · 14:00",
  },
];

const misTorneos = [
  { nombre: "Torneo Inicial Baradero 2026", deporte: "Fútbol", estado: "En curso" as const, jugadores: 97 },
  { nombre: "Champions League", deporte: "Fútbol", estado: "En curso" as const, jugadores: 50 },
  { nombre: "Copa Pádel", deporte: "Pádel", estado: "Próximo" as const, jugadores: 12 },
];

export default function BackofficeDashboardPage() {
  const torneosActivos = misTorneos.filter((t) => t.estado === "En curso").length;

  return (
    <div className="bo-page">
      <BackofficeHeader />

      <main className="bo-content wrap">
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
                  <tr key={i}>
                    <td>{p.torneo}</td>
                    <td>{p.partido}</td>
                    <td>{p.fecha}</td>
                    <td className="bo-table-action">
                      <Link href="/backoffice/torneos" className="btn btn-dark btn-sm">
                        Cargar resultado
                      </Link>
                    </td>
                  </tr>
                ))}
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
                {misTorneos.map((t) => (
                  <tr key={t.nombre}>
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
      </main>
    </div>
  );
}