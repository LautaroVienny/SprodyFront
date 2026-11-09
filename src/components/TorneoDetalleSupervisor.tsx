"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { getTorneo, obtenerLinkInvitacionTorneo, type Fecha } from "@/data/torneos";
import { useAccesoSupervisor } from "@/lib/supervisor";
import { pillClase, pillVisibilidad } from "@/lib/estado-torneo";
import { CopyIcon } from "@/components/BackofficeIcons";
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
  const [toastMensaje, setToastMensaje] = useState("");

  useEffect(() => {
    if (!toastMensaje) return;
    const timer = setTimeout(() => setToastMensaje(""), 3000);
    return () => clearTimeout(timer);
  }, [toastMensaje]);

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
          <EnlaceCompleto className="bo-breadcrumb-back">← Torneos</EnlaceCompleto>
        </p>

        <div className="torneo-head">
          <div style={{ display: "flex", alignItems: "center", gap: ".65rem", flexWrap: "wrap" }}>
            <h1>{torneo.nombre}</h1>
            {(() => {
              const vis = pillVisibilidad(torneo.publico);
              return <span className={vis.clase}>{vis.texto}</span>;
            })()}
          </div>
          <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
        </div>

        {tab === "Resumen" && (
          <>
            {!(torneo.publico ?? true) && (
              <section className="bo-card bo-torneo-link-card" style={{ marginBottom: "1.25rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: ".75rem" }}>
                  <div>
                    <h3 style={{ margin: "0 0 .25rem", fontSize: "1rem" }}>Link de invitación para jugadores</h3>
                    <p className="bo-muted" style={{ margin: 0, fontSize: ".85rem" }}>
                      Este torneo es privado. Compartí este enlace con los jugadores para que puedan acceder e inscribirse.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-lime btn-sm"
                    style={{ display: "inline-flex", alignItems: "center", gap: ".4rem" }}
                    onClick={() => {
                      const link = obtenerLinkInvitacionTorneo(torneo.id);
                      if (navigator?.clipboard?.writeText) {
                        navigator.clipboard.writeText(link).catch(() => {});
                      }
                      setToastMensaje("¡Link del torneo copiado al portapapeles!");
                    }}
                  >
                    <CopyIcon />
                    Copiar link de invitación
                  </button>
                </div>
                <div style={{ marginTop: ".75rem", padding: ".6rem .85rem", background: "var(--offwhite)", borderRadius: "8px", border: "1px solid var(--gris)", fontSize: ".85rem", color: "var(--carbon)", fontFamily: "monospace", wordBreak: "break-all" }}>
                  {obtenerLinkInvitacionTorneo(torneo.id)}
                </div>
              </section>
            )}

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
      </main>

      <nav className="torneo-dock" aria-label="Secciones del torneo">
        {TABS.map((t) => (
          <button key={t} type="button" className="torneo-dock-btn" aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>

      {toastMensaje && (
        <div className="bo-toast" role="status" aria-live="polite">
          <span className="bo-toast-icon">✓</span>
          <span>{toastMensaje}</span>
        </div>
      )}
    </>
  );
}