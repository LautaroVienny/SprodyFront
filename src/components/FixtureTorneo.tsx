"use client";

import { useEffect, useMemo, useState } from "react";
import type { Equipo, Fecha, Goleador, PartidoFixture } from "@/data/torneos";
import Escudo from "@/components/Escudo";

function agruparGoleadores(goleadores: Goleador[], equipoId: string): [string, number][] {
  const conteo = new Map<string, number>();
  goleadores
    .filter((g) => g.equipoId === equipoId)
    .forEach((g) => conteo.set(g.jugador, (conteo.get(g.jugador) ?? 0) + 1));
  return Array.from(conteo.entries());
}

// Fixture con paginación por Jornada/Fecha
export default function FixtureTorneo({
  fixture,
  equipos,
  onAgregarPartido,
  onEditarPartido,
  onEliminarPartido,
  eliminandoId = null,
}: {
  fixture: Fecha[];
  equipos: Equipo[];
  onAgregarPartido?: () => void;
  onEditarPartido?: (p: PartidoFixture) => void;
  /** Si viene, se muestra "Eliminar" en los partidos pendientes. */
  onEliminarPartido?: (p: PartidoFixture, numeroFecha: number) => void;
  /** Partido que se está eliminando: su botón queda deshabilitado. */
  eliminandoId?: string | null;
}) {
  const equipoPorId = (id: string) => equipos.find((e) => e.id === id);
  // Fixture ordenado cronológicamente (Fecha 1, Fecha 2, ...)
  const fixtureOrdenado = useMemo(() => {
    return [...fixture].sort((a, b) => a.numero - b.numero);
  }, [fixture]);

  // Buscar la fecha más relevante para arrancar:
  // 1) La primera fecha que tenga partidos pendientes por jugar (la fecha en curso).
  // 2) O si no hay partidos o ya se jugaron todas, arranca en la Fecha 1 (índice 0).
  const indicePorDefecto = useMemo(() => {
    if (fixtureOrdenado.length === 0) return 0;
    const primeraPendiente = fixtureOrdenado.findIndex((f) => f.partidos.some((p) => !p.jugado));
    return primeraPendiente !== -1 ? primeraPendiente : 0;
  }, [fixtureOrdenado]);

  const [indiceFecha, setIndiceFecha] = useState(() => indicePorDefecto);

  // Sincronizar si cambia el fixture externamente
  useEffect(() => {
    setIndiceFecha(indicePorDefecto);
  }, [indicePorDefecto]);

  // Si el fixture se achica (p. ej. se eliminó el último partido de la última fecha), no quedar fuera de rango.
  const indiceVisible = Math.min(indiceFecha, Math.max(fixtureOrdenado.length - 1, 0));
  const fechaActual = fixtureOrdenado[indiceVisible] ?? null;

  return (
    <section className="bo-card fixture-card">
      <div className="bo-card-head">
        <h2>Fixture</h2>
        {onAgregarPartido && (
          <button type="button" className="btn btn-dark btn-sm" onClick={onAgregarPartido}>
            + Agregar partido
          </button>
        )}
      </div>

      <div className="fixture-content">
        {fixtureOrdenado.length > 0 && (
          <div className="fixture-jornada-nav">
            <button
              type="button"
              className="fixture-jornada-btn"
              disabled={indiceVisible <= 0}
              onClick={() => setIndiceFecha(indiceVisible - 1)}
              aria-label="Fecha anterior"
            >
              ← Anterior
            </button>

            <div className="fixture-jornada-selector">
              <span className="fixture-jornada-titulo">
                Fecha {fechaActual?.numero ?? 1} de {fixtureOrdenado.length}
              </span>
              <select
                className="fixture-jornada-select"
                value={indiceVisible}
                onChange={(e) => setIndiceFecha(Number(e.target.value))}
                aria-label="Seleccionar fecha"
              >
                {fixtureOrdenado.map((f, i) => (
                  <option key={f.numero} value={i}>
                    Fecha {f.numero}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="fixture-jornada-btn"
              disabled={indiceVisible >= fixtureOrdenado.length - 1}
              onClick={() => setIndiceFecha(indiceVisible + 1)}
              aria-label="Fecha siguiente"
            >
              Siguiente →
            </button>
          </div>
        )}

        {fechaActual && (
          <div className="fixture-fecha">
            <div className="fixture-fecha-head">Fecha {fechaActual.numero}</div>

            <ul className="fixture-partidos">
              {fechaActual.partidos.map((p) => {
                const local = equipoPorId(p.equipoLocalId);
                const visitante = equipoPorId(p.equipoVisitanteId);
                const golesLocal = p.goleadores ? agruparGoleadores(p.goleadores, p.equipoLocalId) : [];
                const golesVisitante = p.goleadores ? agruparGoleadores(p.goleadores, p.equipoVisitanteId) : [];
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

                    <div className="fixture-estado" style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
                      {p.jugado ? (
                        <span className="bo-pill bo-pill-dark">Finalizado</span>
                      ) : (
                        <>
                          <span className="fixture-cierre-pill">{p.cierre}</span>
                          {(onEditarPartido || onEliminarPartido) && (
                            <div style={{ display: "flex", gap: ".25rem", marginLeft: ".25rem" }}>
                              {onEditarPartido && (
                                <button
                                  type="button"
                                  className="resultado-editar-btn"
                                  title="Editar partido"
                                  aria-label="Editar partido"
                                  onClick={() => onEditarPartido(p)}
                                >
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M4 20h4L19.5 8.5a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4 16v4z" />
                                    <path d="M13.5 6.5l3 3" />
                                  </svg>
                                </button>
                              )}
                              {onEliminarPartido && (
                                <button
                                  type="button"
                                  className="resultado-editar-btn"
                                  style={{ color: "var(--error)" }}
                                  title="Eliminar partido"
                                  aria-label={`Eliminar ${local?.nombre ?? "Local"} vs ${visitante?.nombre ?? "Visitante"}`}
                                  disabled={eliminandoId === p.id}
                                  aria-busy={eliminandoId === p.id}
                                  onClick={() => onEliminarPartido(p, fechaActual.numero)}
                                >
                                  <svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16">
                                    <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                                  </svg>
                                </button>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {p.jugado && (golesLocal.length > 0 || golesVisitante.length > 0) && (
                      <div className="fixture-goleadores">
                        <div className="fixture-goleadores-col fixture-goleadores-local">
                          {golesLocal.map(([nombre, cant]) => (
                            <p key={nombre}>
                              ⚽ {nombre}
                              {cant > 1 ? ` ×${cant}` : ""}
                            </p>
                          ))}
                        </div>
                        <div className="fixture-goleadores-col fixture-goleadores-visitante">
                          {golesVisitante.map(([nombre, cant]) => (
                            <p key={nombre}>
                              {nombre}
                              {cant > 1 ? ` ×${cant}` : ""} ⚽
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
        )}

        {fixtureOrdenado.length === 0 && (
          <p className="bo-empty-note">Todavía no se cargó el fixture de este torneo.</p>
        )}
      </div>
    </section>
  );
}
