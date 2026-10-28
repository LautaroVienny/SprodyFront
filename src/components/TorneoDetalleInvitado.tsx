"use client";

import { useMemo, useState } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { getTorneo, type Equipo, type Goleador } from "@/data/torneos";

function agruparGoleadores(goleadores: Goleador[], equipoId: string): [string, number][] {
  const delEquipo = goleadores.filter((g) => g.equipoId === equipoId);
  const conteo = new Map<string, number>();
  delEquipo.forEach((g) => conteo.set(g.jugador, (conteo.get(g.jugador) ?? 0) + 1));
  return Array.from(conteo.entries());
}

const TABS = ["Equipos", "Fixture", "Tabla de posiciones"] as const;
type TabId = (typeof TABS)[number];

function slugTab(t: TabId) {
  if (t === "Tabla de posiciones") return "tabla-posiciones";
  return t.toLowerCase();
}

function tabDesdeParam(param: string | null): TabId {
  return TABS.find((t) => slugTab(t) === param) ?? "Equipos";
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" />
    </svg>
  );
}

function Escudo({ src, size = "sm" }: { src?: string; size?: "sm" | "lg" }) {
  const clase = size === "lg" ? "modal-team-crest" : "bo-team-crest";
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- es una imagen subida por el admin (data URL), no un asset estático optimizable.
    return <img src={src} alt="" className={clase} />;
  }
  return (
    <span className={`${clase} bo-team-crest-placeholder`} aria-hidden="true">
      <ShieldIcon />
    </span>
  );
}

export default function TorneoDetalleInvitado({ id }: { id: string }) {
  const torneo = getTorneo(id);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Mismo criterio que en el backoffice: el tab activo vive en la URL para
  // que, si volvés al listado y volvés a entrar, siempre arranque fresco
  // (ver nota de la navegación "dura" más abajo).
  const [tab, setTabState] = useState<TabId>(() => tabDesdeParam(searchParams.get("tab")));

  function setTab(t: TabId) {
    setTabState(t);
    const params = new URLSearchParams(searchParams.toString());
    if (t === "Equipos") {
      params.delete("tab");
    } else {
      params.set("tab", slugTab(t));
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const [equipoAbierto, setEquipoAbierto] = useState<Equipo | null>(null);

  const equipos = useMemo(() => torneo?.equipos ?? [], [torneo]);
  const fixture = useMemo(() => torneo?.fixture ?? [], [torneo]);

  // Misma lógica que en el backoffice: la tabla de posiciones se calcula a
  // partir de los partidos jugados en el fixture, no es un dato cargado aparte.
  // Este hook tiene que ir antes del "if (!torneo)" de abajo: los hooks de
  // React no pueden llamarse condicionalmente ni después de un return.
  const tablaPosiciones = useMemo(() => {
    return equipos
      .map((eq) => {
        let pj = 0;
        let gf = 0;
        let gc = 0;

        fixture.forEach((f) => {
          f.partidos.forEach((p) => {
            if (!p.jugado || p.golesLocal === undefined || p.golesVisitante === undefined) return;
            if (p.equipoLocalId === eq.id) {
              pj += 1;
              gf += p.golesLocal;
              gc += p.golesVisitante;
            } else if (p.equipoVisitanteId === eq.id) {
              pj += 1;
              gf += p.golesVisitante;
              gc += p.golesLocal;
            }
          });
        });

        const dif = gf - gc;
        return {
          id: eq.id,
          nombre: eq.nombre,
          escudo: eq.escudo,
          puntos: eq.puntos,
          pj,
          gf,
          gc,
          dif,
        };
      })
      .sort((a, b) => b.puntos - a.puntos || b.dif - a.dif || b.gf - a.gf);
  }, [equipos, fixture]);

  if (!torneo) {
    return (
      <main className="bo-content wrap">
        <p className="bo-breadcrumb">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- navegación completa (no soft-nav) a propósito, ver comentario de abajo. */}
          <a
            href="/invitado/torneos"
            onClick={(e) => {
              e.preventDefault();
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.href = "/invitado/torneos";
            }}
          >
            Torneos
          </a>{" "}
          / <strong>No encontrado</strong>
        </p>
        <section className="bo-card">
          <p className="bo-empty-note">
            No encontramos ese torneo. Puede que haya sido eliminado o que el enlace esté mal.
          </p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- navegación completa (no soft-nav) a propósito, ver comentario de la breadcrumb de arriba. */}
          <a
            href="/invitado/torneos"
            className="btn btn-dark"
            style={{ marginTop: "1rem" }}
            onClick={(e) => {
              e.preventDefault();
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.href = "/invitado/torneos";
            }}
          >
            Volver al listado
          </a>
        </section>
      </main>
    );
  }

  function equipoPorId(idEquipo: string): Equipo | undefined {
    return equipos.find((e) => e.id === idEquipo);
  }

  return (
    <>
      <main className="bo-content wrap torneo-detalle-content">
        <p className="bo-breadcrumb">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- navegación completa (no soft-nav) a propósito: evita que el tab quede "pegado" al volver a entrar (mismo problema que en el backoffice). */}
          <a
            href="/invitado/torneos"
            onClick={(e) => {
              e.preventDefault();
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.href = "/invitado/torneos";
            }}
          >
            Torneos
          </a>{" "}
          / <strong>{torneo.nombre}</strong>
        </p>

        <div className="torneo-head">
          <h1>{torneo.nombre}</h1>
        </div>

        {tab === "Equipos" && (
          <section className="bo-card">
            <div className="bo-card-head">
              <h2>Equipos</h2>
            </div>
            <div className="bo-table-wrap">
              <table className="bo-table">
                <thead>
                  <tr>
                    <th>Equipos</th>
                    <th aria-hidden="true"></th>
                  </tr>
                </thead>
                <tbody>
                  {equipos.map((eq) => (
                    <tr key={eq.id}>
                      <td>
                        <div className="bo-team-cell">
                          <Escudo src={eq.escudo} />
                          <span>{eq.nombre}</span>
                        </div>
                      </td>
                      <td className="bo-table-action">
                        <button
                          type="button"
                          className="btn btn-dark btn-sm"
                          onClick={() => setEquipoAbierto(eq)}
                        >
                          Ver equipo
                        </button>
                      </td>
                    </tr>
                  ))}
                  {equipos.length === 0 && (
                    <tr>
                      <td colSpan={2} className="bo-table-empty">
                        Este torneo todavía no tiene equipos cargados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "Fixture" && (
          <section className="bo-card fixture-card">
            <div className="bo-card-head">
              <h2>Fixture</h2>
            </div>

            <div className="fixture-content">
              {fixture.map((fecha) => (
                <div key={fecha.numero} className="fixture-fecha">
                  <div className="fixture-fecha-head">Fecha {fecha.numero}</div>

                  <ul className="fixture-partidos">
                    {fecha.partidos.map((p) => {
                      const local = equipoPorId(p.equipoLocalId);
                      const visitante = equipoPorId(p.equipoVisitanteId);
                      const golesLocalAgrupados = p.goleadores ? agruparGoleadores(p.goleadores, p.equipoLocalId) : [];
                      const golesVisitanteAgrupados = p.goleadores
                        ? agruparGoleadores(p.goleadores, p.equipoVisitanteId)
                        : [];
                      return (
                        <li key={p.id} className="fixture-partido">
                          <div className="fixture-partido-row">
                            <div className="fixture-equipo fixture-equipo-local">
                              <Escudo src={local?.escudo} />
                              <span>{local?.nombre ?? "Equipo"}</span>
                            </div>

                            <div className="fixture-centro">
                              {p.jugado ? (
                                <span className="fixture-resultado">
                                  {p.golesLocal} - {p.golesVisitante}
                                </span>
                              ) : (
                                <>
                                  <span className="fixture-fecha-hora">{p.fecha}</span>
                                  <span className="fixture-hora">{p.hora}</span>
                                </>
                              )}
                            </div>

                            <div className="fixture-equipo fixture-equipo-visitante">
                              <span>{visitante?.nombre ?? "Equipo"}</span>
                              <Escudo src={visitante?.escudo} />
                            </div>
                          </div>

                          <div className="fixture-estado">
                            {p.jugado ? (
                              <span className="bo-pill bo-pill-dark">Finalizado</span>
                            ) : (
                              <span className="fixture-cierre-pill">{p.cierre}</span>
                            )}
                          </div>

                          {p.jugado && (golesLocalAgrupados.length > 0 || golesVisitanteAgrupados.length > 0) && (
                            <div className="fixture-goleadores">
                              <div className="fixture-goleadores-col fixture-goleadores-local">
                                {golesLocalAgrupados.map(([nombreJugador, cantidad]) => (
                                  <p key={nombreJugador}>
                                    ⚽ {nombreJugador}
                                    {cantidad > 1 ? ` ×${cantidad}` : ""}
                                  </p>
                                ))}
                              </div>
                              <div className="fixture-goleadores-col fixture-goleadores-visitante">
                                {golesVisitanteAgrupados.map(([nombreJugador, cantidad]) => (
                                  <p key={nombreJugador}>
                                    {nombreJugador}
                                    {cantidad > 1 ? ` ×${cantidad}` : ""} ⚽
                                  </p>
                                ))}
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}

              {fixture.length === 0 && (
                <p className="bo-empty-note">Todavía no se cargó el fixture de este torneo.</p>
              )}
            </div>
          </section>
        )}

        {tab === "Tabla de posiciones" && (
          <section className="bo-card">
            <div className="bo-card-head">
              <h2>Tabla de Posiciones</h2>
            </div>
            <div className="bo-table-wrap">
              <table className="bo-table bo-table-posiciones">
                <thead>
                  <tr>
                    <th>Equipo</th>
                    <th>PJ</th>
                    <th>GF</th>
                    <th>GC</th>
                    <th>DIF</th>
                    <th>PTS</th>
                  </tr>
                </thead>
                <tbody>
                  {tablaPosiciones.map((eq, index) => (
                    <tr key={eq.id}>
                      <td>
                        <div className="bo-team-cell">
                          <span className="bo-pos-rank">{index + 1}</span>
                          <Escudo src={eq.escudo} />
                          <span>{eq.nombre}</span>
                        </div>
                      </td>
                      <td>{eq.pj}</td>
                      <td>{eq.gf}</td>
                      <td>{eq.gc}</td>
                      <td>{eq.dif > 0 ? `+${eq.dif}` : eq.dif}</td>
                      <td className="bo-pos-pts">{eq.puntos}</td>
                    </tr>
                  ))}
                  {tablaPosiciones.length === 0 && (
                    <tr>
                      <td colSpan={6} className="bo-table-empty">
                        Todavía no hay equipos cargados en este torneo.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- navegación completa (no soft-nav), por el mismo motivo que la breadcrumb de arriba. */}
        <a
          href="/invitado/torneos"
          className="btn btn-outline-dark"
          style={{ marginTop: ".5rem" }}
          onClick={(e) => {
            e.preventDefault();
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.href = "/invitado/torneos";
          }}
        >
          Volver al listado
        </a>
      </main>

      <nav className="torneo-dock" aria-label="Secciones del torneo">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className="torneo-dock-btn"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>

      {equipoAbierto && (
        <div className="modal-overlay" onClick={() => setEquipoAbierto(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label={`Datos de ${equipoAbierto.nombre}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setEquipoAbierto(null)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <div className="modal-team-head">
              <Escudo src={equipoAbierto.escudo} size="lg" />
              <h3>{equipoAbierto.nombre}</h3>
            </div>

            <div className="modal-stats">
              <div className="modal-stat">
                <span className="modal-stat-number">{equipoAbierto.puntos}</span>
                <span className="modal-stat-label">Puntos</span>
              </div>
              <div className="modal-stat">
                <span className="modal-stat-number">{equipoAbierto.jugadores.length}</span>
                <span className="modal-stat-label">Jugadores</span>
              </div>
            </div>

            <h4>Plantel</h4>
            {equipoAbierto.jugadores.length > 0 ? (
              <ul className="modal-player-list">
                {equipoAbierto.jugadores.map((j) => (
                  <li key={j}>{j}</li>
                ))}
              </ul>
            ) : (
              <p className="bo-empty-note">Todavía no se cargaron jugadores para este equipo.</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}