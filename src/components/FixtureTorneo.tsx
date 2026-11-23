"use client";

import { useEffect, useMemo, useState } from "react";
import type { Equipo, Fecha, Goleador } from "@/data/torneos";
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
}: {
  fixture: Fecha[];
  equipos: Equipo[];
  onAgregarPartido?: () => void;
}) {
  const equipoPorId = (id: string) => equipos.find((e) => e.id === id);
  // Fixture ordenado cronológicamente (Fecha 1, Fecha 2, ...)
  const fixtureOrdenado = useMemo(() => {
    return [...fixture].sort((a, b) => a.numero - b.numero);
  }, [fixture]);

  // Buscar la fecha más relevante para arrancar:
  // 1) La primera fecha que tenga partidos pendientes por jugar (la fecha en curso).
  // 2) O si ya se jugaron todas, la última fecha disponible.
  const indicePorDefecto = useMemo(() => {
    if (fixtureOrdenado.length === 0) return 0;
    const primeraPendiente = fixtureOrdenado.findIndex((f) => f.partidos.some((p) => !p.jugado));
    return primeraPendiente !== -1 ? primeraPendiente : fixtureOrdenado.length - 1;
  }, [fixtureOrdenado]);

  const [indiceFecha, setIndiceFecha] = useState(() => indicePorDefecto);

  // Sincronizar si cambia el fixture externamente
  useEffect(() => {
    setIndiceFecha(indicePorDefecto);
  }, [indicePorDefecto]);

  const fechaActual = fixtureOrdenado[indiceFecha] ?? null;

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
              disabled={indiceFecha <= 0}
              onClick={() => setIndiceFecha((prev) => prev - 1)}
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
                value={indiceFecha}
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
              disabled={indiceFecha >= fixtureOrdenado.length - 1}
              onClick={() => setIndiceFecha((prev) => prev + 1)}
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

                    <div className="fixture-estado">
                      {p.jugado ? (
                        <span className="bo-pill bo-pill-dark">Finalizado</span>
                      ) : (
                        <span className="fixture-cierre-pill">{p.cierre}</span>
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