"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { getTorneo, type Fecha } from "@/data/torneos";
import { useAccesoSupervisor } from "@/lib/supervisor";
import { pillClase } from "@/lib/estado-torneo";
import FixtureTorneo from "@/components/FixtureTorneo";
import ResultadosTorneo, { type ResultadoCargado } from "@/components/ResultadosTorneo";
import TablaPosicionesTorneo from "@/components/TablaPosicionesTorneo";

const TABS = ["Resumen", "Fixture", "Resultados", "Tabla de posiciones"] as const;
type TabId = (typeof TABS)[number];

function slugTab(t: TabId) {
  return t === "Tabla de posiciones" ? "tabla-posiciones" : t.toLowerCase();
}

function tabDesdeParam(param: string | null): TabId {
  return TABS.find((t) => slugTab(t) === param) ?? "Resumen";
}

const RUTA_LISTADO = "/supervisor/torneos";

// Navegación completa (no soft-nav) para que el tab no quede "pegado" al volver a entrar.
function EnlaceCompleto({ className, style, children }: { className?: string; style?: React.CSSProperties; children: ReactNode }) {
  return (
    <a
      href={RUTA_LISTADO}
      className={className}
      style={style}
      onClick={(e) => {
        e.preventDefault();
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = RUTA_LISTADO;
      }}
    >
      {children}
    </a>
  );
}

export default function TorneoDetalleSupervisor({ id }: { id: string }) {
  const acceso = useAccesoSupervisor();
  const torneo = getTorneo(id);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [tab, setTabState] = useState<TabId>(() => tabDesdeParam(searchParams.get("tab")));
  const [fixture, setFixture] = useState<Fecha[]>(torneo?.fixture ?? []);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    setTabState(tabDesdeParam(tabParam));
  }, [id, searchParams]);

  if (acceso.estado !== "ok") return null;

  function setTab(t: TabId) {
    setTabState(t);
    const params = new URLSearchParams(searchParams.toString());
    if (t === "Resumen") params.delete("tab");
    else params.set("tab", slugTab(t));
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Solo puede entrar a los torneos que el admin le asignó.
  if (!torneo || !acceso.supervisor.torneosIds.includes(torneo.id)) {
    return (
      <main className="bo-content wrap">
        <p className="bo-breadcrumb">
          <EnlaceCompleto>Torneos</EnlaceCompleto> / <strong>No encontrado</strong>
        </p>
        <section className="bo-card">
          <p className="bo-empty-note">
            No encontramos ese torneo entre los que tenés asignados. Puede que el enlace esté mal.
          </p>
          <EnlaceCompleto className="btn btn-dark" style={{ marginTop: "1rem" }}>
            Volver al listado
          </EnlaceCompleto>
        </section>
      </main>
    );
  }

  const equipos = torneo.equipos;
  const pendientes = fixture.flatMap((f) => f.partidos.filter((p) => !p.jugado).map((p) => ({ ...p, numero: f.numero })));

  function guardarResultado(partidoId: string, r: ResultadoCargado) {
    setFixture((prev) =>
      prev.map((f) => ({
        ...f,
        partidos: f.partidos.map((p) => (p.id === partidoId ? { ...p, jugado: true, ...r } : p)),
      }))
    );
  }

  return (
    <>
      <main className="bo-content wrap torneo-detalle-content">
        <p className="bo-breadcrumb">
          <EnlaceCompleto>Torneos</EnlaceCompleto> / <strong>{torneo.nombre}</strong>
        </p>

        <div className="torneo-head">
          <h1>{torneo.nombre}</h1>
          <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
        </div>

        {tab === "Resumen" && (
          <>
            <div className="bo-kpi-row">
              <div className="bo-kpi">
                <span className="bo-kpi-number">{pendientes.length}</span>
                <span className="bo-kpi-label">Partidos sin resultado cargado</span>
              </div>
              <div className="bo-kpi">
                <span className="bo-kpi-number">{torneo.pozo}</span>
                <span className="bo-kpi-label">Pozo total</span>
              </div>
              <div className="bo-kpi">
                <span className="bo-kpi-number">{torneo.jugadores}</span>
                <span className="bo-kpi-label">Jugadores</span>
              </div>
            </div>

            <section className="bo-card">
              <h2>Pendientes de resultado</h2>
              <div className="bo-table-wrap">
                <table className="bo-table">
                  <thead>
                    <tr>
                      <th>Partido</th>
                      <th>Fecha</th>
                      <th aria-hidden="true"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendientes.map((p) => {
                      const l = equipos.find((e) => e.id === p.equipoLocalId)?.nombre ?? "Equipo";
                      const v = equipos.find((e) => e.id === p.equipoVisitanteId)?.nombre ?? "Equipo";
                      return (
                        <tr key={p.id}>
                          <td>
                            {l} vs {v}
                          </td>
                          <td>{p.fecha}</td>
                          <td className="bo-table-action">
                            <button type="button" className="btn btn-dark btn-sm" onClick={() => setTab("Resultados")}>
                              Cargar resultado
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {pendientes.length === 0 && (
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
          </>
        )}

        {tab === "Fixture" && <FixtureTorneo fixture={fixture} equipos={equipos} />}
        {tab === "Resultados" && <ResultadosTorneo fixture={fixture} equipos={equipos} onGuardar={guardarResultado} />}
        {tab === "Tabla de posiciones" && <TablaPosicionesTorneo equipos={equipos} fixture={fixture} />}

        <EnlaceCompleto className="btn btn-outline-dark" style={{ marginTop: ".5rem" }}>
          Volver al inicio
        </EnlaceCompleto>
      </main>

      <nav className="torneo-dock" aria-label="Secciones del torneo">
        {TABS.map((t) => (
          <button key={t} type="button" className="torneo-dock-btn" aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
    </>
  );
}