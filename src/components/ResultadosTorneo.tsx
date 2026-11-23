"use client";

import { useEffect, useMemo, useState } from "react";
import type { Equipo, Fecha, Goleador, PartidoFixture } from "@/data/torneos";
import Escudo from "@/components/Escudo";
import { sanitizarMarcador } from "@/lib/validaciones";

export type ResultadoCargado = {
  golesLocal: number;
  golesVisitante: number;
  goleadores: Goleador[];
};

type Borrador = {
  golesLocal: string;
  golesVisitante: string;
  asignadosLocal: string[];
  asignadosVisitante: string[];
  mostrandoGoleadores: boolean;
  editando: boolean;
};

function borradorInicial(p: PartidoFixture): Borrador {
  const gl = p.goleadores ?? [];
  return {
    golesLocal: p.jugado && p.golesLocal !== undefined ? String(p.golesLocal) : "",
    golesVisitante: p.jugado && p.golesVisitante !== undefined ? String(p.golesVisitante) : "",
    asignadosLocal: gl.filter((g) => g.equipoId === p.equipoLocalId).map((g) => g.jugador),
    asignadosVisitante: gl.filter((g) => g.equipoId === p.equipoVisitanteId).map((g) => g.jugador),
    mostrandoGoleadores: false,
    editando: false,
  };
}

function PanelGoleadores({
  equipo,
  goles,
  asignados,
  onAgregar,
  onQuitar,
}: {
  equipo?: Equipo;
  goles: number;
  asignados: string[];
  onAgregar: (jugador: string) => void;
  onQuitar: (indice: number) => void;
}) {
  const diferencia = goles - asignados.length;
  return (
    <div className="resultado-goleadores-col">
      <h6>Goles de {equipo?.nombre}</h6>
      {(equipo?.jugadores ?? []).length > 0 ? (
        <div className="jugador-resultados resultado-goleadores-roster">
          {equipo!.jugadores.map((nombre) => (
            <button key={nombre} type="button" className="jugador-resultado-row" onClick={() => onAgregar(nombre)}>
              <span>{nombre}</span>
              <span className="jugador-add-ic" aria-hidden="true">
                +
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="bo-empty-note">Este equipo no tiene jugadores cargados.</p>
      )}
      {asignados.length > 0 && (
        <ul className="jugador-chip-list">
          {asignados.map((nombre, i) => (
            <li key={i} className="jugador-chip">
              {nombre}
              <button type="button" aria-label={`Quitar gol de ${nombre}`} onClick={() => onQuitar(i)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="resultado-goleadores-conteo">
        {asignados.length} / {goles} goles asignados
        {diferencia > 0 && ` (Faltan ${diferencia})`}
        {diferencia < 0 && ` (Sobran ${-diferencia})`}
      </p>
    </div>
  );
}

// Carga de resultados: marcador + quién metió cada gol. Los goles asignados
// tienen que coincidir con el marcador de cada equipo.
export default function ResultadosTorneo({
  fixture,
  equipos,
  onGuardar,
}: {
  fixture: Fecha[];
  equipos: Equipo[];
  onGuardar: (partidoId: string, resultado: ResultadoCargado) => void;
}) {
  const [borradores, setBorradores] = useState<Record<string, Borrador>>({});

  const equipoPorId = (id: string) => equipos.find((e) => e.id === id);
  const getBorrador = (p: PartidoFixture) => borradores[p.id] ?? borradorInicial(p);

  function actualizar(p: PartidoFixture, cambios: Partial<Borrador>) {
    setBorradores((prev) => ({ ...prev, [p.id]: { ...(prev[p.id] ?? borradorInicial(p)), ...cambios } }));
  }

  function editar(p: PartidoFixture) {
    setBorradores((prev) => ({ ...prev, [p.id]: { ...borradorInicial(p), editando: true } }));
  }

  function confirmar(p: PartidoFixture) {
    const b = getBorrador(p);
    onGuardar(p.id, {
      golesLocal: Number(b.golesLocal) || 0,
      golesVisitante: Number(b.golesVisitante) || 0,
      goleadores: [
        ...b.asignadosLocal.map((jugador) => ({ jugador, equipoId: p.equipoLocalId })),
        ...b.asignadosVisitante.map((jugador) => ({ jugador, equipoId: p.equipoVisitanteId })),
      ],
    });
    // TODO: conectar con el backend real para guardar el resultado.
    setBorradores((prev) => {
      const copia = { ...prev };
      delete copia[p.id];
      return copia;
    });
  }

  function guardarClick(p: PartidoFixture) {
    const b = getBorrador(p);
    const nL = Number(b.golesLocal) || 0;
    const nV = Number(b.golesVisitante) || 0;
    const coincide = b.asignadosLocal.length === nL && b.asignadosVisitante.length === nV;
    if (nL + nV === 0) {
      confirmar(p);
    } else if (!b.mostrandoGoleadores || !coincide) {
      // Si falta/sobra algún gol asignado, mostramos el selector en vez de guardar.
      actualizar(p, { mostrandoGoleadores: true });
    } else {
      confirmar(p);
    }
  }

  const soloDigitos = (v: string) => v.replace(/[^0-9]/g, "");
  const fixtureOrdenado = useMemo(() => {
    return [...fixture].sort((a, b) => a.numero - b.numero);
  }, [fixture]);

  // Fecha por defecto: la primera con partidos pendientes o la última disponible
  const indicePorDefecto = useMemo(() => {
    if (fixtureOrdenado.length === 0) return 0;
    const primeraPendiente = fixtureOrdenado.findIndex((f) => f.partidos.some((p) => !p.jugado));
    return primeraPendiente !== -1 ? primeraPendiente : fixtureOrdenado.length - 1;
  }, [fixtureOrdenado]);

  const [indiceFecha, setIndiceFecha] = useState(() => indicePorDefecto);

  useEffect(() => {
    setIndiceFecha(indicePorDefecto);
  }, [indicePorDefecto]);

  const fechaActual = fixtureOrdenado[indiceFecha] ?? null;

  return (
    <section className="bo-card fixture-card">
      <div className="bo-card-head">
        <h2>Resultados</h2>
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
                const b = getBorrador(p);
                const editando = !p.jugado || b.editando;
                const nL = Number(b.golesLocal) || 0;
                const nV = Number(b.golesVisitante) || 0;
                const puedeGuardar = b.golesLocal !== "" && b.golesVisitante !== "";
                const coincide = b.asignadosLocal.length === nL && b.asignadosVisitante.length === nV;
                const textoBoton = nL + nV === 0 || (b.mostrandoGoleadores && coincide) ? "Confirmar resultado" : "Guardar";
                const mostrarPanel = editando && b.mostrandoGoleadores && (nL > 0 || nV > 0 || b.asignadosLocal.length > 0 || b.asignadosVisitante.length > 0);

                return (
                  <li key={p.id} className="resultado-partido">
                    <div className="resultado-partido-row">
                      <span className="resultado-equipo resultado-equipo-local">
                        <Escudo src={local?.escudo} />
                        {local?.nombre ?? "Equipo"}
                      </span>

                      <span className="resultado-centro">
                        {editando ? (
                          <span className="resultado-marcador-edit">
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={3}
                              className="resultado-score-input"
                              value={b.golesLocal}
                              onChange={(e) =>
                                actualizar(p, {
                                  golesLocal: sanitizarMarcador(e.target.value, 3),
                                  mostrandoGoleadores: false,
                                })
                              }
                              onKeyDown={(e) => {
                                if (["e", "E", "+", "-", "."].includes(e.key)) {
                                  e.preventDefault();
                                }
                              }}
                              placeholder="0"
                              aria-label={`Goles de ${local?.nombre ?? "equipo local"}`}
                            />
                            <span>-</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={3}
                              className="resultado-score-input"
                              value={b.golesVisitante}
                              onChange={(e) =>
                                actualizar(p, {
                                  golesVisitante: sanitizarMarcador(e.target.value, 3),
                                  mostrandoGoleadores: false,
                                })
                              }
                              onKeyDown={(e) => {
                                if (["e", "E", "+", "-", "."].includes(e.key)) {
                                  e.preventDefault();
                                }
                              }}
                              placeholder="0"
                              aria-label={`Goles de ${visitante?.nombre ?? "equipo visitante"}`}
                            />
                          </span>
                        ) : (
                          <span className="resultado-marcador">
                            {p.golesLocal} - {p.golesVisitante}
                          </span>
                        )}
                        <p className="resultado-fecha-hora">
                          {p.fecha} · {p.hora}
                        </p>
                      </span>

                      <span className="resultado-equipo resultado-equipo-visitante">
                        {visitante?.nombre ?? "Equipo"}
                        <Escudo src={visitante?.escudo} />
                      </span>
                    </div>

                    <div className="resultado-accion">
                      {editando ? (
                        <button type="button" className="btn btn-lime btn-sm" disabled={!puedeGuardar} onClick={() => guardarClick(p)}>
                          {textoBoton}
                        </button>
                      ) : (
                        <>
                          <span className="bo-pill bo-pill-lima">Guardado</span>
                          <button type="button" className="resultado-editar-btn" aria-label="Editar resultado" onClick={() => editar(p)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M4 20h4L19.5 8.5a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4 16v4z" />
                              <path d="M13.5 6.5l3 3" />
                            </svg>
                          </button>
                        </>
                      )}
                    </div>

                    {mostrarPanel && (
                      <div className="resultado-goleadores-pick">
                        {(nL > 0 || b.asignadosLocal.length > 0) && (
                          <PanelGoleadores
                            equipo={local}
                            goles={nL}
                            asignados={b.asignadosLocal}
                            onAgregar={(j) => actualizar(p, { asignadosLocal: [...b.asignadosLocal, j] })}
                            onQuitar={(i) => actualizar(p, { asignadosLocal: b.asignadosLocal.filter((_, k) => k !== i) })}
                          />
                        )}
                        {(nV > 0 || b.asignadosVisitante.length > 0) && (
                          <PanelGoleadores
                            equipo={visitante}
                            goles={nV}
                            asignados={b.asignadosVisitante}
                            onAgregar={(j) => actualizar(p, { asignadosVisitante: [...b.asignadosVisitante, j] })}
                            onQuitar={(i) => actualizar(p, { asignadosVisitante: b.asignadosVisitante.filter((_, k) => k !== i) })}
                          />
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {fixtureOrdenado.length === 0 && <p className="bo-empty-note">Todavía no se cargó el fixture de este torneo.</p>}
      </div>
    </section>
  );
}