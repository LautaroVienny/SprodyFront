"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BackofficeHeader from "@/components/BackofficeHeader";
import { pillVisibilidad } from "@/lib/estado-torneo";
import { apiListarTorneos } from "@/lib/api";
import type { TorneoCardResponse } from "@/lib/types/torneos";

export default function BackofficeDashboardPage() {
  const router = useRouter();
  const [torneos, setTorneos] = useState<TorneoCardResponse[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function cargarTorneosAdmin() {
      try {
        setCargando(true);
        setError(null);
        // Pedimos todos los torneos del organizador (públicos y privados)
        const res = await apiListarTorneos({ soloMisTorneos: true, limit: 50 });
        setTorneos(res.data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error al cargar los torneos");
      } finally {
        setCargando(false);
      }
    }
    cargarTorneosAdmin();
  }, []);

  const torneosActivos = torneos.length;
  const partidosPendientes: Array<{ torneoId: string; torneoNombre: string; partido: string; fecha: string }> = [];

  function irATorneo(id: string) {
    router.push(`/backoffice/torneos/${id}`);
  }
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
                </tr>
              </thead>
              <tbody>
                {partidosPendientes.map((p, i) => (
                  <tr key={i} className="bo-row-clickable" onClick={() => irATorneo(p.torneoId)}>
                    <td>{p.torneoNombre}</td>
                    <td>{p.partido}</td>
                    <td>{p.fecha}</td>
                  </tr>
                ))}
                {partidosPendientes.length === 0 && (
                  <tr>
                    <td colSpan={3} className="bo-table-empty">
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
                {cargando ? (
                  <tr>
                    <td colSpan={5} className="bo-table-empty">
                      Cargando torneos...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={5} className="bo-table-empty bo-load-error">
                      <span role="alert">{error}</span>
                    </td>
                  </tr>
                ) : (
                  <>
                    {torneos.map((t) => {
                      const esPublico = t.visibilidad === "publico";
                      const vis = pillVisibilidad(esPublico);
                      return (
                        <tr key={t.id} className="bo-row-clickable" onClick={() => irATorneo(t.id)}>
                          <td>{t.nombre}</td>
                          <td>{t.deporteNombre}</td>
                          <td>
                            <span className={vis.clase}>{vis.texto}</span>
                          </td>
                          <td>
                            <span className="bo-pill bo-pill-lima">
                              En curso
                            </span>
                          </td>
                          <td>{t.cantidadParticipantes}</td>
                        </tr>
                      );
                    })}
                    {torneos.length === 0 && (
                      <tr>
                        <td colSpan={5} className="bo-table-empty">
                          Todavía no creaste torneos.
                        </td>
                      </tr>
                    )}
                  </>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}