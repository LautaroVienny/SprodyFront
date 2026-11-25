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
import { apiUnirseTorneo, apiListarTorneos, apiListarPosiciones } from "@/lib/api";
import type { StandingItem } from "@/lib/types/torneos";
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
  const [torneoDinamico, setTorneoDinamico] = useState<Torneo | null>(null);
  const [cargandoTorneo, setCargandoTorneo] = useState(!getTorneo(id));

  const torneoMock = getTorneo(id);
  const torneo = torneoMock || torneoDinamico;

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [tab, setTabState] = useState<TabId>(() => tabDesdeParam(searchParams.get("tab")));

    useEffect(() => {
    async function sincronizarEstadoTorneo() {
      try {
        if (!torneoMock) setCargandoTorneo(true);

        // Consultamos en paralelo: la lista pública (para datos) y mis torneos (para saber si ya estoy adentro)
        const [resTodos, resMios] = await Promise.all([
          !torneoMock ? apiListarTorneos({ limit: 50 }) : Promise.resolve(null),
          apiListarTorneos({ soloMisTorneos: true, limit: 50 }).catch(() => null),
        ]);

        if (resTodos) {
          const encontrado = resTodos.data.find((t) => t.id === id);
          if (encontrado) {
            setTorneoDinamico({
              id: encontrado.id,
              nombre: encontrado.nombre,
              deporte: encontrado.deporteNombre,
              estado: "En curso",
              publico: encontrado.visibilidad === "publico",
              jugadores: encontrado.cantidadParticipantes,
              pozo: "$0",
              ciudad: encontrado.ciudad || undefined,
              direccion: encontrado.complejo || undefined,
              partidosPendientes: [],
              equipos: [],
            });
          }
        }

        // Si este torneo está en mis torneos de la base de datos, marco que ya estoy inscripto
        if (resMios && resMios.data.some((t) => t.id === id)) {
          setInscripto(true);
        }
      } catch (err) {
        console.error("Error al sincronizar estado del torneo:", err);
      } finally {
        setCargandoTorneo(false);
      }
    }
    sincronizarEstadoTorneo();
  }, [id, torneoMock]);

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


  const [posiciones, setPosiciones] = useState<StandingItem[]>([]);
  const [cargandoPosiciones, setCargandoPosiciones] = useState(false);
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

  // Cargar posiciones reales del backend
  useEffect(() => {
    if (!inscripto || tab !== "Ranking de predicciones") return;
    async function cargarPosiciones() {
      try {
        setCargandoPosiciones(true);
        const res = await apiListarPosiciones(id, {
          page: paginaRanking,
          limit: FILAS_RANKING_POR_PAGINA,
          busqueda: busquedaRanking.trim().length >= 3 ? busquedaRanking.trim() : undefined,
        });
        setPosiciones(res.data);
      } catch (err) {
        console.error("Error al cargar ranking:", err);
      } finally {
        setCargandoPosiciones(false);
      }
    }
    cargarPosiciones();
  }, [id, inscripto, tab, paginaRanking, busquedaRanking]);

  const totalPaginasRanking = Math.ceil(posiciones.length / FILAS_RANKING_POR_PAGINA) || 1;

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

  if (cargandoTorneo) {
    return (
      <main className="bo-content wrap">
        <p className="bo-empty-note" style={{ padding: "2rem 0" }}>Cargando información del torneo...</p>
      </main>
    );
  }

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

                {!inscripto ? (
          <section className="bo-card jg-aviso-inscripcion" style={{ marginBottom: "1.25rem" }}>
            <div>
              <p>Todavía no estás inscripto en este torneo. Solicitá tu ingreso para poder participar y cargar pronósticos.</p>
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
        ) : (
          <>
            {/* Solo se muestran las pestañas si el jugador ya está inscripto */}
            {tab === "Fixture" && <FixtureTorneo fixture={fixture} equipos={equipos} />}
            {tab === "Predicciones" && (
              <section className="bo-card fixture-card">
                ...
              </section>
            )}
                        {tab === "Tabla de posiciones" && <TablaPosicionesTorneo equipos={equipos} fixture={fixture} />}

                        {/* TAB 4: Ranking de predicciones (Conectado con backend) */}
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
                      placeholder="Buscar jugador por nombre o apellido…"
                      aria-label="Buscar jugador en el ranking"
                    />
                  </div>
                </div>

                <div className="bo-table-wrap">
                  <table className="bo-table">
                    <thead>
                      <tr>
                        <th>Puesto</th>
                        <th>Jugador</th>
                        <th>Puntos</th>
                        <th>Aciertos exactos</th>
                        <th>Aciertos ganador</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cargandoPosiciones ? (
                        <tr>
                          <td colSpan={5} className="bo-table-empty">
                            Cargando ranking...
                          </td>
                        </tr>
                      ) : (
                        <>
                          {posiciones.map((u) => {
                            const nombreCompleto = u.usuario.apellido
                              ? `${u.usuario.nombre} ${u.usuario.apellido}`
                              : u.usuario.nombre;

                            return (
                              <tr
                                key={u.usuario.id}
                                className={`ranking-row ${u.recibePremio ? "ranking-row-top3" : ""}`}
                              >
                                <td className="ranking-col-puesto">
                                  <span className="puesto-numero">#{u.posicion}</span>
                                  {u.posicion === 1 && <span className="puesto-medalla">🥇</span>}
                                  {u.posicion === 2 && <span className="puesto-medalla">🥈</span>}
                                  {u.posicion === 3 && <span className="puesto-medalla">🥉</span>}
                                </td>
                                <td>
                                  <div style={{ display: "flex", alignItems: "center", gap: ".4rem" }}>
                                    <strong style={{ color: "var(--carbon)" }}>{nombreCompleto}</strong>
                                    {u.recibePremio && (
                                      <span className="bo-pill bo-pill-lima" style={{ fontSize: ".68rem", padding: ".15rem .45rem" }}>
                                        Premio
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td style={{ fontWeight: 800, color: "var(--carbon)", fontSize: ".95rem" }}>{u.puntos}</td>
                                <td className="bo-muted">{u.aciertosExactos}</td>
                                <td className="bo-muted">{u.aciertosGanador}</td>
                              </tr>
                            );
                          })}
                          {posiciones.length === 0 && (
                            <tr>
                              <td colSpan={5} className="bo-table-empty">
                                {busquedaRanking.trim() !== ""
                                  ? "No se encontraron jugadores con esa búsqueda."
                                  : "Todavía no hay jugadores en el ranking."}
                              </td>
                            </tr>
                          )}
                        </>
                      )}
                    </tbody>
                  </table>
                </div>

                <Paginacion
                  paginaActual={paginaRanking}
                  totalPaginas={totalPaginasRanking}
                  totalElementos={posiciones.length}
                  porPagina={FILAS_RANKING_POR_PAGINA}
                  onCambiarPagina={(pag) => setPaginaRanking(pag)}
                />
              </section>
            )}
          </>
        )}
      </main>

      {/* Dock inferior: solo visible si el jugador ya está inscripto */}
      {inscripto && (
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
      )}

    </>
  );
}
