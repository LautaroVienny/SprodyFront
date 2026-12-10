"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccesoSupervisor } from "@/lib/supervisor";
import { pillClase, pillVisibilidad } from "@/lib/estado-torneo";
import { apiListarTorneos } from "@/lib/api";
import type { TorneoCardResponse } from "@/lib/types/torneos";


export default function SupervisorDashboard() {
  const router = useRouter();
  const acceso = useAccesoSupervisor();
  const [torneos, setTorneos] = useState<TorneoCardResponse[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function cargarTorneos() {
      try {
        setCargando(true);
        setError(null);
        const res = await apiListarTorneos({ soloMisTorneos: true, limit: 50 });
        setTorneos(res.data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error al cargar los torneos");
      } finally {
        setCargando(false);
      }
    }
    cargarTorneos();
  }, []);

  if (acceso.estado !== "ok") return null;

  const torneosActivos = torneos.length;
  const partidosPendientes: Array<{ torneoId: string; torneoNombre: string; partido: string; fecha: string }> = [];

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
                    const vis = pillVisibilidad(t.visibilidad === "publico");
                    return (
                      <tr key={t.id} className="bo-row-clickable" onClick={() => irATorneo(t.id)}>
                        <td>{t.nombre}</td>
                        <td>{t.deporteNombre}</td>
                        <td>
                          <span className={vis.clase}>{vis.texto}</span>
                        </td>
                        <td>
                          <span className={pillClase("En curso")}>En curso</span>
                        </td>
                        <td>{t.cantidadParticipantes}</td>
                      </tr>
                    );
                  })}
                  {torneos.length === 0 && (
                    <tr>
                      <td colSpan={5} className="bo-table-empty">
                        Todavía no tenés torneos asignados.
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}