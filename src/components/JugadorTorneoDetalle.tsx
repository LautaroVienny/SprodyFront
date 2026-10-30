"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { getTorneo, type EstadoTorneo, type PartidoFixture, type Torneo } from "@/data/torneos";
import {
  estaInscripto,
  evaluarPronostico,
  getPronosticos,
  guardarPronostico,
  inscribirEnTorneo,
  nombreEquipo,
  PUNTOS_EXACTO,
  PUNTOS_GANADOR,
  puntosDe,
  rankingDe,
  type Pronostico,
} from "@/data/jugador";

const TABS = ["Partidos", "Posiciones", "Ranking"] as const;
type TabId = (typeof TABS)[number];

const MAX_GOLES = 20;

function pillClase(estado: EstadoTorneo) {
  if (estado === "En curso") return "bo-pill bo-pill-lima";
  if (estado === "Finalizado") return "bo-pill bo-pill-dark";
  return "bo-pill";
}

// ---------- Contador con botones - y + ----------
function Contador({
  valor,
  onChange,
  etiqueta,
}: {
  valor: number;
  onChange: (nuevo: number) => void;
  etiqueta: string;
}) {
  return (
    <div className="jg-counter">
      <button
        type="button"
        aria-label={`Restar un gol a ${etiqueta}`}
        onClick={() => onChange(Math.max(0, valor - 1))}
        disabled={valor === 0}
      >
        −
      </button>
      <span aria-live="polite" aria-label={`Goles de ${etiqueta}`}>
        {valor}
      </span>
      <button
        type="button"
        aria-label={`Sumar un gol a ${etiqueta}`}
        onClick={() => onChange(Math.min(MAX_GOLES, valor + 1))}
        disabled={valor === MAX_GOLES}
      >
        +
      </button>
    </div>
  );
}

// ---------- Tabla de posiciones de los equipos ----------
function calcularPosiciones(torneo: Torneo) {
  const partidos = (torneo.fixture ?? []).flatMap((f) => f.partidos);

  return torneo.equipos
    .map((eq) => {
      let pj = 0, g = 0, e = 0, p = 0, gf = 0, gc = 0;
      partidos.forEach((pa) => {
        if (!pa.jugado || pa.golesLocal === undefined || pa.golesVisitante === undefined) return;
        const esLocal = pa.equipoLocalId === eq.id;
        const esVisitante = pa.equipoVisitanteId === eq.id;
        if (!esLocal && !esVisitante) return;
        const propios = esLocal ? pa.golesLocal : pa.golesVisitante;
        const ajenos = esLocal ? pa.golesVisitante : pa.golesLocal;
        pj += 1;
        gf += propios;
        gc += ajenos;
        if (propios > ajenos) g += 1;
        else if (propios === ajenos) e += 1;
        else p += 1;
      });
      return { id: eq.id, nombre: eq.nombre, puntos: eq.puntos, pj, g, e, p, gf, gc };
    })
    .sort((a, b) => b.puntos - a.puntos || b.gf - b.gc - (a.gf - a.gc) || b.gf - a.gf);
}

export default function JugadorTorneoDetalle({ id }: { id: string }) {
  const torneo = getTorneo(id);

  const [tab, setTab] = useState<TabId>("Partidos");
  const [inscripto, setInscripto] = useState(() => estaInscripto(id));

  // Pronósticos ya guardados (partidoId -> pronóstico).
  const [pronosticos, setPronosticos] = useState<Record<string, Pronostico>>(() => getPronosticos());
  // Lo que el jugador está tocando con los botones - / + antes de guardar.
  const [borradores, setBorradores] = useState<Record<string, Pronostico>>({});
  // Partidos que tienen el pronóstico abierto para editar.
  const [editando, setEditando] = useState<string[]>([]);

  const posiciones = useMemo(() => (torneo ? calcularPosiciones(torneo) : []), [torneo]);
  const ranking = useMemo(
    () => (torneo ? rankingDe(torneo, pronosticos) : []),
    // `inscripto` cambia el ranking (aparecés vos cuando te inscribís).
    [torneo, pronosticos, inscripto]
  );

  if (!torneo) {
    return (
      <main className="bo-content wrap">
        <section className="bo-card">
          <p className="bo-empty-note">
            No encontramos ese torneo. Puede que haya sido eliminado o que el enlace esté mal.
          </p>
          <Link href="/jugador" className="btn btn-dark" style={{ margin: "1rem 0" }}>
            Volver a mis torneos
          </Link>
        </section>
      </main>
    );
  }

  const premiados = torneo.cantidadGanadores ?? 1;
  const podio = ranking.slice(0, 3);

  function valorActual(p: PartidoFixture): Pronostico {
    return borradores[p.id] ?? pronosticos[p.id] ?? { golesLocal: 0, golesVisitante: 0 };
  }

  function cambiarBorrador(p: PartidoFixture, cambio: Partial<Pronostico>) {
    setBorradores((prev) => ({ ...prev, [p.id]: { ...valorActual(p), ...cambio } }));
  }

  function guardar(p: PartidoFixture) {
    const valor = valorActual(p);
    guardarPronostico(p.id, valor);
    setPronosticos((prev) => ({ ...prev, [p.id]: valor }));
    setBorradores((prev) => {
      const copia = { ...prev };
      delete copia[p.id];
      return copia;
    });
    setEditando((prev) => prev.filter((x) => x !== p.id));
  }

  function eliminar(p: PartidoFixture) {
    const ok = window.confirm("¿Seguro que querés eliminar este pronóstico?");
    if (!ok) return;
    // TODO: conectar con el backend real para eliminar el pronóstico.
    setPronosticos((prev) => {
      const copia = { ...prev };
      delete copia[p.id];
      return copia;
    });
    setEditando((prev) => prev.filter((x) => x !== p.id));
  }

  function inscribirme() {
    inscribirEnTorneo(torneo!.id);
    setInscripto(true);
  }

  function renderPartido(p: PartidoFixture, numeroFecha: number) {
    const local = nombreEquipo(torneo!, p.equipoLocalId);
    const visitante = nombreEquipo(torneo!, p.equipoVisitanteId);
    const guardado = pronosticos[p.id];
    const enEdicion = !p.jugado && (!guardado || editando.includes(p.id));
    const valor = valorActual(p);

    // Estado que se muestra arriba a la derecha de la tarjeta.
    let estadoPill = <span className="fixture-cierre-pill">{p.cierre}</span>;
    if (p.jugado) estadoPill = <span className="bo-pill bo-pill-dark">Finalizado</span>;
    else if (guardado && !enEdicion) estadoPill = <span className="bo-pill bo-pill-lima">✓ Guardado</span>;

    return (
      <li key={p.id} className="jg-match">
        <div className="jg-match-head">
          <span>
            {torneo!.nombre} · Fecha {numeroFecha} · {p.fecha} {p.hora}
          </span>
          {estadoPill}
        </div>

        <div className="jg-match-body">
          <div className="jg-match-team">
            <strong>{local}</strong>
            {enEdicion ? (
              <Contador
                valor={valor.golesLocal}
                etiqueta={local}
                onChange={(n) => cambiarBorrador(p, { golesLocal: n })}
              />
            ) : (
              <span className="jg-match-score">
                {p.jugado ? p.golesLocal : guardado?.golesLocal}
              </span>
            )}
          </div>

          <span className="jg-match-vs">VS</span>

          <div className="jg-match-team">
            <strong>{visitante}</strong>
            {enEdicion ? (
              <Contador
                valor={valor.golesVisitante}
                etiqueta={visitante}
                onChange={(n) => cambiarBorrador(p, { golesVisitante: n })}
              />
            ) : (
              <span className="jg-match-score">
                {p.jugado ? p.golesVisitante : guardado?.golesVisitante}
              </span>
            )}
          </div>
        </div>

        {p.jugado ? (
          <ResultadoDelPronostico partido={p} pronostico={guardado} />
        ) : !inscripto ? null : enEdicion ? (
          <div className="jg-match-actions">
            <button type="button" className="btn btn-dark" onClick={() => guardar(p)}>
              Guardar pronóstico
            </button>
            {guardado && (
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => setEditando((prev) => prev.filter((x) => x !== p.id))}
              >
                Cancelar
              </button>
            )}
          </div>
        ) : (
          <div className="jg-match-actions">
            <button
              type="button"
              className="btn btn-outline-dark"
              onClick={() => setEditando((prev) => [...prev, p.id])}
            >
              ✎ Editar pronóstico
            </button>
            <button type="button" className="btn-text-danger" onClick={() => eliminar(p)}>
              Eliminar pronóstico
            </button>
          </div>
        )}
      </li>
    );
  }

  return (
    <main className="bo-content wrap">
      <p className="bo-breadcrumb">
        <Link href="/jugador">Mis torneos</Link> / <strong>{torneo.nombre}</strong>
      </p>

      <div className="torneo-head">
        <h1>{torneo.nombre}</h1>
        <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
      </div>

      <div className="bo-tabs jg-tabs" role="group" aria-label="Secciones del torneo">
        {TABS.map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {!inscripto && (
        <section className="bo-card jg-aviso-inscripcion">
          <p>Todavía no estás inscripto en este torneo. Inscribite para poder pronosticar.</p>
          <button type="button" className="btn btn-dark" onClick={inscribirme}>
            Inscribirme
          </button>
        </section>
      )}

      {tab === "Partidos" && (
        <>
          <p className="jg-reglas">
            Resultado exacto: <strong>{PUNTOS_EXACTO} pts</strong> · Acertar ganador o empate:{" "}
            <strong>{PUNTOS_GANADOR} pt</strong>
          </p>

          {(torneo.fixture ?? []).length > 0 ? (
            (torneo.fixture ?? []).map((fecha) => (
              <section key={fecha.numero} className="jg-fecha">
                <h2 className="jg-fecha-title">Fecha {fecha.numero}</h2>
                <ul className="jg-match-list">
                  {fecha.partidos.map((p) => renderPartido(p, fecha.numero))}
                </ul>
              </section>
            ))
          ) : (
            <section className="bo-card">
              <p className="bo-empty-note" style={{ paddingBottom: "1rem" }}>
                El organizador todavía no cargó los partidos de este torneo.
              </p>
            </section>
          )}
        </>
      )}

      {tab === "Posiciones" && (
        <section className="bo-card">
          <h2>Tabla de posiciones</h2>
          <div className="bo-table-wrap">
            <table className="bo-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Equipo</th>
                  <th>PTS</th>
                  <th>PJ</th>
                  <th>G</th>
                  <th>E</th>
                  <th>P</th>
                  <th>GF</th>
                  <th>GC</th>
                </tr>
              </thead>
              <tbody>
                {posiciones.map((eq, i) => (
                  <tr key={eq.id}>
                    <td>{i + 1}</td>
                    <td style={{ fontWeight: 600 }}>{eq.nombre}</td>
                    <td style={{ fontWeight: 800 }}>{eq.puntos}</td>
                    <td>{eq.pj}</td>
                    <td>{eq.g}</td>
                    <td>{eq.e}</td>
                    <td>{eq.p}</td>
                    <td>{eq.gf}</td>
                    <td>{eq.gc}</td>
                  </tr>
                ))}
                {posiciones.length === 0 && (
                  <tr>
                    <td colSpan={9} className="bo-table-empty">
                      Todavía no hay equipos cargados en este torneo.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "Ranking" && (
        <>
          {podio.length > 0 && (
            <section className="bo-card jg-podio-card">
              <h2>Podio de jugadores</h2>
              <div className="jg-podio">
                {/* Orden visual: 2º - 1º - 3º */}
                {[podio[1], podio[0], podio[2]].map((fila, i) =>
                  fila ? (
                    <div
                      key={fila.id}
                      className={`jg-podio-puesto jg-podio-${[2, 1, 3][i]}${fila.esVos ? " jg-es-vos" : ""}`}
                    >
                      <span className="jg-podio-nombre">
                        {fila.nombre}
                        {fila.esVos && " (vos)"}
                      </span>
                      <span className="jg-podio-pts">{fila.puntos} pts</span>
                      <div className="jg-podio-bloque">#{[2, 1, 3][i]}</div>
                    </div>
                  ) : (
                    <div key={`vacio-${i}`} className="jg-podio-puesto" aria-hidden="true" />
                  )
                )}
              </div>
              <p className="jg-pozo">
                Pozo total del torneo: <strong>{torneo.pozo}</strong>
              </p>
            </section>
          )}

          <section className="bo-card">
            <h2>Ranking general</h2>
            <div className="bo-table-wrap">
              <table className="bo-table">
                <thead>
                  <tr>
                    <th>Puesto</th>
                    <th>Jugador</th>
                    <th>Puntos</th>
                    <th aria-hidden="true"></th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.map((fila, i) => (
                    <tr key={fila.id} className={fila.esVos ? "jg-fila-vos" : undefined}>
                      <td style={{ fontWeight: 700 }}>{i + 1}</td>
                      <td style={{ fontWeight: 600 }}>
                        {fila.nombre}
                        {fila.esVos && " (vos)"}
                      </td>
                      <td style={{ fontWeight: 800 }}>{fila.puntos}</td>
                      <td className="bo-table-action">
                        {i < premiados && <span className="bo-pill bo-pill-lima">Premio</span>}
                      </td>
                    </tr>
                  ))}
                  {ranking.length === 0 && (
                    <tr>
                      <td colSpan={4} className="bo-table-empty">
                        Todavía no hay jugadores en el ranking.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <Link href="/jugador" className="btn btn-outline-dark" style={{ alignSelf: "flex-start" }}>
        Volver a mis torneos
      </Link>
    </main>
  );
}

// Cartel debajo de un partido ya jugado: qué pronosticaste y cuántos puntos sumaste.
function ResultadoDelPronostico({
  partido,
  pronostico,
}: {
  partido: PartidoFixture;
  pronostico?: Pronostico;
}) {
  if (!pronostico) {
    return <p className="jg-match-resultado">No pronosticaste este partido.</p>;
  }
  const resultado = evaluarPronostico(pronostico, partido);
  const puntos = puntosDe(resultado);
  const texto =
    resultado === "exacto" ? "Acierto exacto" : resultado === "ganador" ? "Acertaste el ganador" : "Fallado";

  return (
    <p className="jg-match-resultado">
      Tu pronóstico: {pronostico.golesLocal} - {pronostico.golesVisitante} ·{" "}
      <span className={puntos > 0 ? "jg-acierto" : "jg-fallado"}>
        {texto} (+{puntos} pts)
      </span>
    </p>
  );
}