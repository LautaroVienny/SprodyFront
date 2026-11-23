"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { getTorneo, type PartidoFixture, type Torneo } from "@/data/torneos";
import {
  estaInscripto,
  evaluarPronostico,
  getPronosticos,
  guardarPronostico,
  inscribirEnTorneo,
  puntosDe,
  rankingDe,
  type Pronostico,
} from "@/data/jugador";
import { pillClase } from "@/lib/estado-torneo";
import { useAccesoJugador } from "@/lib/jugador-auth";
import FixtureTorneo from "@/components/FixtureTorneo";
import TablaPosicionesTorneo from "@/components/TablaPosicionesTorneo";
import Escudo from "@/components/Escudo";
import Paginacion from "@/components/Paginacion";
import { apiUnirseTorneo } from "@/lib/api";
import { sanitizarMarcador } from "@/lib/validaciones";

const TABS = ["Fixture", "Predicciones", "Tabla de posiciones", "Ranking de predicciones"] as const;
type TabId = (typeof TABS)[number];

function slugTab(t: TabId): string {
  if (t === "Tabla de posiciones") return "tabla-posiciones";
  if (t === "Ranking de predicciones") return "ranking-predicciones";
  return t.toLowerCase();
}

function tabDesdeParam(param: string | null): TabId {
  return TABS.find((t) => slugTab(t) === param) ?? "Fixture";
}

function StarAwardIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

const RUTA_LISTADO = "/jugador";

function EnlaceCompleto({
  className,
  style,
  children,
}: {
  className?: string;
  style?: React.CSSProperties;
  children: ReactNode;
}) {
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

export default function JugadorTorneoDetalle({ id }: { id: string }) {
  const acceso = useAccesoJugador();
  const torneo = getTorneo(id);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [tab, setTabState] = useState<TabId>(() => tabDesdeParam(searchParams.get("tab")));

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    setTabState(tabDesdeParam(tabParam));
  }, [id, searchParams]);
  const [inscripto, setInscripto] = useState(() => estaInscripto(id));

  const [inscribiendo, setInscribiendo] = useState(false);
  const [mensajeInscripcion, setMensajeInscripcion] = useState<string | null>(null);
  const [toastMensaje, setToastMensaje] = useState("");

  // Pronósticos ya confirmados (partidoId -> Pronostico)
  const [pronosticos, setPronosticos] = useState<Record<string, Pronostico>>(() => getPronosticos());

  // Borradores de edición en pantalla (inputs numéricos de goles)
  const [borradores, setBorradores] = useState<Record<string, { golesLocal: string; golesVisitante: string }>>({});
  const [editando, setEditando] = useState<string[]>([]);

  const [perfilUsuarioAbierto, setPerfilUsuarioAbierto] = useState<{
    id: string;
    nombre: string;
    puntos: number;
  } | null>(null);

  const [busquedaRanking, setBusquedaRanking] = useState("");
  const [paginaRanking, setPaginaRanking] = useState(1);
  const FILAS_RANKING_POR_PAGINA = 15;

  function setTab(t: TabId) {
    setTabState(t);
    const params = new URLSearchParams(searchParams.toString());
    if (t === "Fixture") params.delete("tab");
    else params.set("tab", slugTab(t));
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const ranking = useMemo(
    () => (torneo ? rankingDe(torneo, pronosticos) : []),
    [torneo, pronosticos, inscripto]
  );

  // Posición del usuario actual dentro del ranking completo
  const miPosicionEnRanking = useMemo(() => {
    const idx = ranking.findIndex((u) => u.esVos);
    if (idx === -1) return null;
    return {
      puesto: idx + 1,
      fila: ranking[idx],
    };
  }, [ranking]);

  const rankingFiltrado = useMemo(() => {
    const texto = busquedaRanking.trim().toLowerCase();
    if (!texto) return ranking;
    return ranking.filter((u) => u.nombre.toLowerCase().includes(texto));
  }, [ranking, busquedaRanking]);

  const totalPaginasRanking = Math.ceil(rankingFiltrado.length / FILAS_RANKING_POR_PAGINA) || 1;
  const rankingPaginado = useMemo(() => {
    const inicio = (paginaRanking - 1) * FILAS_RANKING_POR_PAGINA;
    return rankingFiltrado.slice(inicio, inicio + FILAS_RANKING_POR_PAGINA);
  }, [rankingFiltrado, paginaRanking]);

  const fixture = torneo?.fixture ?? [];
  const fixtureOrdenado = useMemo(() => {
    return [...fixture].sort((a, b) => a.numero - b.numero);
  }, [fixture]);

  // Fecha por defecto: la primera con partidos pendientes por jugar o la última disponible
  const indiceFechaPorDefecto = useMemo(() => {
    if (fixtureOrdenado.length === 0) return 0;
    const primeraPendiente = fixtureOrdenado.findIndex((f) => f.partidos.some((p) => !p.jugado));
    return primeraPendiente !== -1 ? primeraPendiente : fixtureOrdenado.length - 1;
  }, [fixtureOrdenado]);

  const [indiceFechaPredicciones, setIndiceFechaPredicciones] = useState(() => indiceFechaPorDefecto);

  useEffect(() => {
    setIndiceFechaPredicciones(indiceFechaPorDefecto);
  }, [indiceFechaPorDefecto]);

  const fechaActualPredicciones = fixtureOrdenado[indiceFechaPredicciones] ?? null;

  if (acceso.estado !== "ok") return null;

  if (!torneo) {
    return (
      <main className="bo-content wrap">
        <p className="bo-breadcrumb">
          <EnlaceCompleto>Torneos</EnlaceCompleto> / <strong>No encontrado</strong>
        </p>
        <section className="bo-card">
          <p className="bo-empty-note">
            No encontramos ese torneo. Puede que haya sido eliminado o que el enlace esté mal.
          </p>
          <EnlaceCompleto className="btn btn-dark" style={{ marginTop: "1rem" }}>
            Volver a mis torneos
          </EnlaceCompleto>
        </section>
      </main>
    );
  }

  const equipos = torneo.equipos;
  const premiados = torneo.cantidadGanadores ?? 1;

  
async function inscribirme() {
  if (!torneo) return; 
  setInscribiendo(true);
  setMensajeInscripcion(null);
  try {
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(torneo.id);
    if (esUUID) {
      const res = await apiUnirseTorneo(torneo.id);
      if (res.resultado === "ingresado") {
        setInscripto(true);
        setToastMensaje("¡Te uniste al torneo exitosamente!");
      } else {
        setMensajeInscripcion("Solicitud enviada. Quedó pendiente de aprobación por el organizador.");
        setToastMensaje("Solicitud de ingreso enviada");
      }
    } else {
      // Fallback para torneos mock
      setInscripto(true);
      setToastMensaje("¡Te inscribiste al torneo!");
    }
  } catch (err: any) {
      if (err.message && err.message.toLowerCase().includes("ya sos participante")) {
        setInscripto(true);
        inscribirEnTorneo(torneo.id); 
        setToastMensaje("¡Ya sos participante de este torneo!");
      } else {
        setMensajeInscripcion(err.message || "No se pudo completar la inscripción");
      }
    } finally {
    setInscribiendo(false);
  }
}

  const equipoPorId = (eqId: string) => equipos.find((e) => e.id === eqId);

  function getBorrador(p: PartidoFixture) {
    if (borradores[p.id]) return borradores[p.id];
    const guardado = pronosticos[p.id];
    if (guardado) {
      return { golesLocal: String(guardado.golesLocal), golesVisitante: String(guardado.golesVisitante) };
    }
    return { golesLocal: "", golesVisitante: "" };
  }

  function actualizarBorrador(p: PartidoFixture, cambios: Partial<{ golesLocal: string; golesVisitante: string }>) {
    setBorradores((prev) => ({
      ...prev,
      [p.id]: {
        ...getBorrador(p),
        ...cambios,
      },
    }));
  }

  function handleGuardarPronostico(p: PartidoFixture) {
    const b = getBorrador(p);
    if (!b.golesLocal.trim() || !b.golesVisitante.trim()) return;

    const nLocal = parseInt(b.golesLocal, 10);
    const nVisitante = parseInt(b.golesVisitante, 10);
    if (isNaN(nLocal) || isNaN(nVisitante) || nLocal < 0 || nVisitante < 0) return;

    const valor: Pronostico = { golesLocal: nLocal, golesVisitante: nVisitante };
    guardarPronostico(p.id, valor);
    setPronosticos((prev) => ({ ...prev, [p.id]: valor }));
    setEditando((prev) => prev.filter((x) => x !== p.id));
    setToastMensaje("Pronóstico guardado exitosamente");
  }

  function activarEdicion(p: PartidoFixture) {
    setEditando((prev) => [...prev, p.id]);
  }

  return (
    <>
      <main className="bo-content wrap torneo-detalle-content">
        <p className="bo-breadcrumb">
          <EnlaceCompleto className="bo-breadcrumb-back">← Torneos</EnlaceCompleto>
        </p>

        <div className="torneo-head">
          <h1>{torneo.nombre}</h1>
          <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
        </div>

        {!inscripto && (
          <section className="bo-card jg-aviso-inscripcion" style={{ marginBottom: "1.25rem" }}>
            <div>
              <p>Todavía no estás inscripto en este torneo. Inscribite para poder cargar tus pronósticos.</p>
              {!torneo.publico && (torneo.costoInscripcion || torneo.aliasTransferencia) && (
                <p style={{ margin: ".35rem 0 0", fontSize: ".85rem", fontWeight: 500, color: "var(--suave-claro)" }}>
                  {torneo.costoInscripcion && (
                    <>
                      Inscripción: <strong style={{ color: "var(--carbon)" }}>{torneo.costoInscripcion}</strong>
                    </>
                  )}
                  {torneo.costoInscripcion && torneo.aliasTransferencia && " · "}
                  {torneo.aliasTransferencia && (
                    <>
                      Alias para transferir:{" "}
                      <strong style={{ fontFamily: "monospace", color: "var(--carbon)" }}>
                        {torneo.aliasTransferencia}
                      </strong>
                    </>
                  )}
                </p>
              )}
            </div>
            {mensajeInscripcion && (
              <p style={{ color: "var(--lima-oscuro)", fontSize: ".88rem", fontWeight: 600, marginTop: ".5rem" }}>
                {mensajeInscripcion}
              </p>
            )}
            <button type="button" className="btn btn-dark" onClick={inscribirme} disabled={inscribiendo}>
              {inscribiendo ? "Procesando..." : "Inscribirme"}
            </button>
          </section>
        )}

        {/* TAB 1: Fixture (Idéntico a supervisor/admin/invitado) */}
        {tab === "Fixture" && <FixtureTorneo fixture={fixture} equipos={equipos} />}

        {/* TAB 2: Predicciones (Mismo diseño y estructura que Resultados del admin/supervisor) */}
        {tab === "Predicciones" && (
          <section className="bo-card fixture-card">
            <div className="bo-card-head" style={{ flexWrap: "wrap", gap: ".5rem" }}>
              <h2>Mis Predicciones</h2>
              <span className="bo-muted" style={{ fontSize: ".82rem", fontWeight: 600 }}>
                Resultado exacto: 3 pts · Acertar ganador/empate: 1 pt
              </span>
            </div>

            <div className="fixture-content">
              {fixtureOrdenado.length > 0 && (
                <div className="fixture-jornada-nav">
                  <button
                    type="button"
                    className="fixture-jornada-btn"
                    disabled={indiceFechaPredicciones <= 0}
                    onClick={() => setIndiceFechaPredicciones((prev) => prev - 1)}
                    aria-label="Fecha anterior"
                  >
                    ← Anterior
                  </button>

                  <div className="fixture-jornada-selector">
                    <span className="fixture-jornada-titulo">
                      Fecha {fechaActualPredicciones?.numero ?? 1} de {fixtureOrdenado.length}
                    </span>
                    <select
                      className="fixture-jornada-select"
                      value={indiceFechaPredicciones}
                      onChange={(e) => setIndiceFechaPredicciones(Number(e.target.value))}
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
                    disabled={indiceFechaPredicciones >= fixtureOrdenado.length - 1}
                    onClick={() => setIndiceFechaPredicciones((prev) => prev + 1)}
                    aria-label="Fecha siguiente"
                  >
                    Siguiente →
                  </button>
                </div>
              )}

              {fechaActualPredicciones && (
                <div className="fixture-fecha">
                  <div className="fixture-fecha-head">Fecha {fechaActualPredicciones.numero}</div>

                  <ul className="fixture-partidos">
                    {fechaActualPredicciones.partidos.map((p) => {
                      const local = equipoPorId(p.equipoLocalId);
                      const visitante = equipoPorId(p.equipoVisitanteId);
                      const pronosticoGuardado = pronosticos[p.id];
                      const b = getBorrador(p);

                      // Si el partido ya fue jugado, no se puede pronosticar.
                      // Si no fue jugado: se puede editar si no está guardado o si el usuario hizo clic en "Modificar".
                      const puedePronosticar = !p.jugado;
                      const estaEditando = puedePronosticar && (!pronosticoGuardado || editando.includes(p.id));
                      const puedeGuardar =
                        b.golesLocal.trim() !== "" &&
                        b.golesVisitante.trim() !== "" &&
                        !isNaN(Number(b.golesLocal)) &&
                        !isNaN(Number(b.golesVisitante));

                      return (
                        <li key={p.id} className="resultado-partido">
                          <div className="resultado-partido-row">
                            <div className="resultado-equipo resultado-equipo-local">
                              <Escudo src={local?.escudo} />
                              <span>{local?.nombre ?? "Equipo"}</span>
                            </div>

                            <div className="resultado-centro">
                              {estaEditando ? (
                                <span className="resultado-marcador-edit">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    maxLength={3}
                                    className="resultado-score-input"
                                    value={b.golesLocal}
                                    onChange={(e) =>
                                      actualizarBorrador(p, {
                                        golesLocal: sanitizarMarcador(e.target.value, 3),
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
                                      actualizarBorrador(p, {
                                        golesVisitante: sanitizarMarcador(e.target.value, 3),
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
                              ) : pronosticoGuardado ? (
                                <span className="resultado-marcador">
                                  {pronosticoGuardado.golesLocal} - {pronosticoGuardado.golesVisitante}
                                </span>
                              ) : (
                                <span className="resultado-marcador" style={{ color: "var(--suave-claro)" }}>
                                  - vs -
                                </span>
                              )}

                              <p className="resultado-fecha-hora">
                                {p.fecha} · {p.hora}
                              </p>
                            </div>

                            <div className="resultado-equipo resultado-equipo-visitante">
                              <span>{visitante?.nombre ?? "Equipo"}</span>
                              <Escudo src={visitante?.escudo} />
                            </div>
                          </div>

                          <div className="resultado-accion">
                            {p.jugado ? (
                              <div style={{ textAlign: "center", fontSize: ".85rem" }}>
                                <span className="bo-pill bo-pill-dark" style={{ marginRight: ".5rem" }}>
                                  Partido finalizado ({p.golesLocal} - {p.golesVisitante})
                                </span>
                                {pronosticoGuardado ? (
                                  (() => {
                                    const res = evaluarPronostico(pronosticoGuardado, p);
                                    const pts = puntosDe(res);
                                    const texto =
                                      res === "exacto"
                                        ? "¡Acierto exacto!"
                                        : res === "ganador"
                                        ? "¡Acertaste el resultado!"
                                        : "Fallado";
                                    return (
                                      <span
                                        style={{
                                          fontWeight: 700,
                                          color: pts > 0 ? "#1f8a3b" : "#c83b31",
                                        }}
                                      >
                                        {texto} (+{pts} pts)
                                      </span>
                                    );
                                  })()
                                ) : (
                                  <span className="bo-muted">No pronosticaste este partido</span>
                                )}
                              </div>
                            ) : estaEditando ? (
                              <button
                                type="button"
                                className="btn btn-lime btn-sm"
                                disabled={!puedeGuardar}
                                onClick={() => handleGuardarPronostico(p)}
                              >
                                Guardar pronóstico
                              </button>
                            ) : (
                              <>
                                <span className="bo-pill bo-pill-lima">✓ Pronóstico guardado</span>
                                <button
                                  type="button"
                                  className="resultado-editar-btn"
                                  onClick={() => activarEdicion(p)}
                                  aria-label="Modificar pronóstico"
                                >
                                  <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M4 20h4L19.5 8.5a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4 16v4z" />
                                    <path d="M13.5 6.5l3 3" />
                                  </svg>
                                  <span>Modificar</span>
                                </button>
                              </>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {fixtureOrdenado.length === 0 && (
                <p className="bo-empty-note" style={{ padding: "1.5rem 0" }}>
                  Todavía no hay fechas cargadas en este torneo.
                </p>
              )}
            </div>
          </section>
        )}

        {/* TAB 3: Tabla de posiciones (Idéntica a admin/supervisor/invitado) */}
        {tab === "Tabla de posiciones" && <TablaPosicionesTorneo equipos={equipos} fixture={fixture} />}

        {/* TAB 4: Ranking de predicciones (Idéntico a admin) */}
        {tab === "Ranking de predicciones" && (
          <section className="bo-card">
            <div className="bo-card-head" style={{ flexWrap: "wrap", gap: ".75rem" }}>
              <h2>Ranking de Predicciones</h2>
              <div style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
                <span className="bo-muted" style={{ fontSize: ".82rem", fontWeight: 600 }}>
                  Premios configurados:
                </span>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: ".35rem .85rem",
                    borderRadius: "999px",
                    border: "1.5px solid var(--gris)",
                    background: "var(--offwhite)",
                    fontWeight: 700,
                    fontSize: ".82rem",
                    color: "var(--carbon)",
                  }}
                >
                  {premiados === 1
                    ? "Solo al primero (1 ganador)"
                    : premiados === 2
                    ? "Primero y segundo (2 ganadores)"
                    : "Primero, segundo y tercero (3 ganadores)"}
                </span>
              </div>
            </div>

            {/* Banner destacado con la posición del jugador logueado */}
            {miPosicionEnRanking && (
              <div className="ranking-mi-posicion-banner">
                <div className="info-usuario">
                  <span className="puesto-badge">#{miPosicionEnRanking.puesto}</span>
                  <span>
                    Tu posición actual: <strong>{miPosicionEnRanking.fila.nombre}</strong> (Vos)
                  </span>
                </div>
                <div className="puntos-badge">
                  {miPosicionEnRanking.fila.puntos} pts
                </div>
              </div>
            )}

            <div className="bo-filter-row" style={{ marginBottom: "1rem" }}>
              <div className="bo-search">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M21 21l-4.3-4.3" />
                </svg>
                <input
                  type="search"
                  value={busquedaRanking}
                  onChange={(e) => {
                    setBusquedaRanking(e.target.value);
                    setPaginaRanking(1);
                  }}
                  placeholder="Buscar participante por nombre…"
                  aria-label="Buscar participante en el ranking"
                />
              </div>
            </div>

            <div className="bo-table-wrap">
              <table className="bo-table">
                <thead>
                  <tr>
                    <th style={{ width: "50px", textAlign: "center" }}>#</th>
                    <th>Jugador</th>
                    <th style={{ textAlign: "center" }}>PTS</th>
                    <th style={{ textAlign: "center" }}>Premio</th>
                    <th aria-hidden="true" style={{ textAlign: "right" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {rankingPaginado.map((u) => {
                    const puesto = ranking.findIndex((x) => x.id === u.id) + 1;
                    const tienePremio = puesto <= premiados;
                    const estrellaClase =
                      puesto === 1
                        ? "bo-star-gold"
                        : puesto === 2
                        ? "bo-star-silver"
                        : "bo-star-bronze";

                    return (
                      <tr key={u.id} style={u.esVos ? { background: "rgba(190, 242, 100, .1)" } : undefined}>
                        <td style={{ textAlign: "center", fontWeight: 700, color: "var(--suave-claro)" }}>
                          {puesto}
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {u.nombre}
                          {u.esVos && (
                            <span
                              style={{
                                marginLeft: ".45rem",
                                fontSize: ".74rem",
                                background: "var(--carbon)",
                                color: "var(--lima)",
                                padding: ".15rem .45rem",
                                borderRadius: "999px",
                                fontWeight: 800,
                              }}
                            >
                              Vos
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: "center", fontWeight: 800 }}>{u.puntos}</td>
                        <td style={{ textAlign: "center" }}>
                          {tienePremio ? (
                            <span className="bo-premio-badge">
                              Premio
                              <span className={`bo-premio-star ${estrellaClase}`}>
                                <StarAwardIcon />
                              </span>
                            </span>
                          ) : (
                            <span className="bo-muted">-</span>
                          )}
                        </td>
                        <td className="bo-table-action">
                          <button
                            type="button"
                            className="bo-btn-perfil"
                            onClick={() => setPerfilUsuarioAbierto(u)}
                          >
                            Ver perfil
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {rankingFiltrado.length === 0 && (
                    <tr>
                      <td colSpan={5} className="bo-table-empty">
                        {busquedaRanking
                          ? "No se encontraron participantes con esa búsqueda."
                          : "Todavía no hay jugadores en el ranking."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <Paginacion
              paginaActual={paginaRanking}
              totalPaginas={totalPaginasRanking}
              totalElementos={rankingFiltrado.length}
              porPagina={FILAS_RANKING_POR_PAGINA}
              onCambiarPagina={(pag) => setPaginaRanking(pag)}
            />
          </section>
        )}
      </main>

      {/* Dock inferior idéntico al admin, supervisor e invitado */}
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

      {/* Modal para ver perfil de usuario en el ranking */}
      {perfilUsuarioAbierto && (
        <div className="modal-overlay" onClick={() => setPerfilUsuarioAbierto(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label={`Perfil de ${perfilUsuarioAbierto.nombre}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setPerfilUsuarioAbierto(null)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <h3>{perfilUsuarioAbierto.nombre}</h3>
            <p className="bo-muted" style={{ marginTop: "-.5rem", marginBottom: "1.2rem", fontSize: ".88rem" }}>
              Pronósticos y rendimiento en {torneo.nombre}
            </p>

            <div className="modal-stats">
              <div className="modal-stat">
                <span className="modal-stat-number">{perfilUsuarioAbierto.puntos}</span>
                <span className="modal-stat-label">Puntos obtenidos</span>
              </div>
              <div className="modal-stat">
                <span className="modal-stat-number">
                  #{ranking.findIndex((x) => x.id === perfilUsuarioAbierto.id) + 1}
                </span>
                <span className="modal-stat-label">Posición</span>
              </div>
            </div>

            <div className="modal-form-actions" style={{ marginTop: "1rem" }}>
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => setPerfilUsuarioAbierto(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
