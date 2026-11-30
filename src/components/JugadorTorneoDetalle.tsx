"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { getTorneoMock, type PartidoFixture, type Torneo, type Equipo, type Fecha } from "@/data/torneos";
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
import { calcularCierreTexto } from "@/lib/cierre";
import Escudo from "@/components/Escudo";
import Paginacion from "@/components/Paginacion";
import { 
  apiUnirseTorneo, 
  apiListarTorneos, 
  apiListarPosiciones, 
  apiListarEquipos, 
  apiListarPartidos, 
  apiListarMisPronosticos, 
  apiGuardarPronostico,
  apiAbandonarTorneo
} from "@/lib/api";
import type { StandingItem } from "@/lib/types/torneos";
import {
  sanitizarMarcador,
  sanitizarTexto,
  formatearCostoInscripcion,
  MAX_LONGITUD_BUSQUEDA,
} from "@/lib/validaciones";
import { mensajeDeError, useToast } from "@/components/feedback/FeedbackProvider";

const TABS = ["Fixture", "Predicciones", "Tabla de posiciones", "Ranking de predicciones", "Equipos"] as const;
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
  // Para un id del back (UUID) mandan siempre los datos del back; el mock es solo para ids de prueba.
  const torneoMock = getTorneoMock(id);
  const [cargandoTorneo, setCargandoTorneo] = useState(!torneoMock);
  const torneo = torneoMock ?? torneoDinamico;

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
              estado: encontrado.estado === "finalizado" ? "Finalizado" : "En curso",
              publico: encontrado.visibilidad === "publico",
              jugadores: encontrado.cantidadParticipantes,
              pozo: "$0",
              ciudad: encontrado.ciudad || undefined,
              direccion: encontrado.complejo || undefined,
              // Se conserva ausente (no visible) ≠ null (gratis).
              costoInscripcion: encontrado.costoInscripcion,
              aliasTransferencia: encontrado.aliasTransferencia,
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
  const toast = useToast();

  // Modal para abandonar torneo
  const [modalAbandonar, setModalAbandonar] = useState(false);
  const [abandonando, setAbandonando] = useState(false);
  const [errorAbandonar, setErrorAbandonar] = useState<string | null>(null);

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

  // Equipos del torneo
  const [equiposApi, setEquiposApi] = useState<Equipo[]>([]);
  const [cargandoEquipos, setCargandoEquipos] = useState(false);
  const [equipoAbierto, setEquipoAbierto] = useState<Equipo | null>(null);

  const cargarEquiposTorneo = () => {
    if (!id || !inscripto) return;
    setCargandoEquipos(true);
    apiListarEquipos(id)
      .then((data) => {
        const adaptados: Equipo[] = data.map((eq) => ({
          id: eq.id,
          nombre: eq.nombre,
          puntos: 0,
          jugadores: [],
        }));
        setEquiposApi(adaptados);
      })
      .catch((err) => console.error("Error al cargar equipos:", err))
      .finally(() => setCargandoEquipos(false));
  };

  useEffect(() => {
    if (inscripto) {
      cargarEquiposTorneo();
    }
  }, [id, inscripto]);

  // Cargar fixture y pronósticos reales del jugador
  const [fixtureApi, setFixtureApi] = useState<Fecha[]>([]);
  const [jornadaActualSeleccionada, setJornadaActualSeleccionada] = useState(1);
  const [hayPartidosJugados, setHayPartidosJugados] = useState(false);

  const cargarFixtureYPronosticos = (jornada?: number) => {
    if (!id || !inscripto) return;
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(id);
    if (!esUUID) return;

    Promise.all([
      apiListarPartidos(id, jornada).catch(() => null),
      apiListarMisPronosticos(id, jornada).catch(() => null),
    ]).then(([resFixture, resPronosticos]) => {
      if (!resFixture?.data) return;
      const jornadaNum = resFixture.meta.jornada;
      setJornadaActualSeleccionada(jornadaNum);

      // Si en los metadatos de las jornadas hay algún partido con estado jugado, bloqueamos el botón de abandonar
      if (resFixture.meta?.jornadas) {
        const algunJugadoEnMeta = resFixture.meta.jornadas.some((j) => j.partidos > j.pendientes);
        const algunJugadoEnData = resFixture.data.some((p) => p.estado === "jugado");
        if (algunJugadoEnMeta || algunJugadoEnData) {
          setHayPartidosJugados(true);
        }
      }

      // Sincronizamos pronósticos guardados
      if (resPronosticos?.items) {
        const nuevosPron: Record<string, Pronostico> = {};
        resPronosticos.items.forEach((row) => {
          if (row.pronostico) {
            nuevosPron[row.partido.id] = {
              golesLocal: row.pronostico.marcadorLocal,
              golesVisitante: row.pronostico.marcadorVisitante,
            };
          }
        });
        setPronosticos((prev) => ({ ...prev, ...nuevosPron }));
      }

      const partidosAdaptados: PartidoFixture[] = resFixture.data.map((m) => {
        let fechaStr = "A confirmar";
        let horaStr = "--:--";
        let cierreStr = "";
        if (m.fecha) {
          const d = new Date(m.fecha);
          fechaStr = d.toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });
          horaStr = d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });

          let cfgCierre: string | null = null;
          cierreStr = calcularCierreTexto(d, cfgCierre);
        }
        return {
          id: m.id,
          equipoLocalId: m.local.id,
          equipoVisitanteId: m.visitante.id,
          fecha: fechaStr,
          hora: horaStr,
          cierre: cierreStr,
          jugado: m.estado === "jugado",
          pronosticosAbiertos: m.pronosticosAbiertos ?? true,
          cierrePronosticos: m.cierrePronosticos ?? null,
          golesLocal: m.marcadorLocal ?? undefined,
          golesVisitante: m.marcadorVisitante ?? undefined,
        };
      });

      const jornadasConPartidos = resFixture.meta.jornadas.filter((j) => j.partidos > 0 || j.numero === 1);
      const todasLasJornadas: Fecha[] = jornadasConPartidos.map((j) => ({
        numero: j.numero,
        partidos: j.numero === jornadaNum ? partidosAdaptados : [],
      }));

      if (todasLasJornadas.length === 0) {
        todasLasJornadas.push({ numero: 1, partidos: partidosAdaptados });
      }

      setFixtureApi(todasLasJornadas);
    });
  };

  useEffect(() => {
    if (inscripto) {
      cargarFixtureYPronosticos();
    }
  }, [id, inscripto]);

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
        const busquedaLimpia = sanitizarTexto(busquedaRanking, MAX_LONGITUD_BUSQUEDA);
        const res = await apiListarPosiciones(id, {
          page: paginaRanking,
          limit: FILAS_RANKING_POR_PAGINA,
          busqueda: busquedaLimpia.length >= 3 ? busquedaLimpia : undefined,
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

  const fixture = fixtureApi.length > 0 ? fixtureApi : (torneo?.fixture ?? []);
  const fixtureOrdenado = useMemo(() => {
    return [...fixture].sort((a, b) => a.numero - b.numero);
  }, [fixture]);

  // Fecha por defecto: la primera con partidos pendientes o la Fecha 1
  const indiceFechaPorDefecto = useMemo(() => {
    if (fixtureOrdenado.length === 0) return 0;
    const primeraPendiente = fixtureOrdenado.findIndex((f) => f.partidos.some((p) => !p.jugado));
    return primeraPendiente !== -1 ? primeraPendiente : 0;
  }, [fixtureOrdenado]);

  const [indiceFechaPredicciones, setIndiceFechaPredicciones] = useState(() => indiceFechaPorDefecto);
  const fechaActualPredicciones = fixtureOrdenado[indiceFechaPredicciones] ?? null;

  useEffect(() => {
    setIndiceFechaPredicciones(indiceFechaPorDefecto);
  }, [indiceFechaPorDefecto]);

  function cambiarFechaPredicciones(nuevoIndice: number) {
    setIndiceFechaPredicciones(nuevoIndice);
    const jornadaDestino = fixtureOrdenado[nuevoIndice]?.numero;
    if (jornadaDestino) {
      cargarFixtureYPronosticos(jornadaDestino);
    }
  }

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

  const equipos = (torneo.equipos && torneo.equipos.length > 0) ? torneo.equipos : equiposApi;
  const premiados = torneo.cantidadGanadores ?? 1;

  async function copiarAlias(alias: string) {
    try {
      await navigator.clipboard.writeText(alias);
      toast.exito("Alias copiado");
    } catch {
      toast.error("No se pudo copiar el alias");
    }
  }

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
        toast.exito("¡Te uniste al torneo exitosamente!");
      } else {
        // Estado que queda a la vista (no es un aviso pasajero): sin toast duplicado.
        setMensajeInscripcion("Solicitud enviada. Quedó pendiente de aprobación por el organizador.");
      }
    } else {
      // Fallback para torneos mock
      setInscripto(true);
      toast.exito("¡Te inscribiste al torneo!");
    }
  } catch (err: any) {
      if (err.message && err.message.toLowerCase().includes("ya sos participante")) {
        setInscripto(true);
        inscribirEnTorneo(torneo.id); 
        toast.exito("¡Ya sos participante de este torneo!");
      } else {
        toast.error(mensajeDeError(err, "No se pudo completar la inscripción"));
      }
    } finally {
      setInscribiendo(false);
    }
  }

  async function handleConfirmarAbandonar() {
    if (!torneo?.id) return;
    setAbandonando(true);
    setErrorAbandonar(null);
    try {
      const esUUID = /^[0-9a-fA-F-]{36}$/.test(torneo.id);
      if (esUUID) {
        await apiAbandonarTorneo(torneo.id);
      }
      setInscripto(false);
      setModalAbandonar(false);
      toast.exito("Has abandonado el torneo con éxito.");
    } catch (err: any) {
      setErrorAbandonar(mensajeDeError(err, "No se pudo abandonar el torneo"));
    } finally {
      setAbandonando(false);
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

    async function handleGuardarPronostico(p: PartidoFixture) {
    const b = getBorrador(p);
    if (!b.golesLocal.trim() || !b.golesVisitante.trim()) return;

    const nLocal = parseInt(b.golesLocal, 10);
    const nVisitante = parseInt(b.golesVisitante, 10);
    if (isNaN(nLocal) || isNaN(nVisitante) || nLocal < 0 || nVisitante < 0) return;

    const valor: Pronostico = { golesLocal: nLocal, golesVisitante: nVisitante };

    const esUUID = /^[0-9a-fA-F-]{36}$/.test(p.id);
    if (esUUID && id) {
      try {
        await apiGuardarPronostico(id, p.id, {
          marcadorLocal: nLocal,
          marcadorVisitante: nVisitante,
        });
      } catch (err: any) {
        toast.error(mensajeDeError(err, "Error al guardar el pronóstico"));
        return;
      }
    } else {
      guardarPronostico(p.id, valor);
    }

    setPronosticos((prev) => ({ ...prev, [p.id]: valor }));
    setEditando((prev) => prev.filter((x) => x !== p.id));
    toast.exito("Pronóstico guardado exitosamente");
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
          <div style={{ display: "flex", alignItems: "center", gap: ".65rem", flexWrap: "wrap" }}>
            <h1>{torneo.nombre}</h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: ".75rem" }}>
            <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
            {inscripto && torneo.estado !== "Finalizado" && !hayPartidosJugados && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  setErrorAbandonar(null);
                  setModalAbandonar(true);
                }}
                title="Abandonar este torneo (solo disponible antes del inicio de la competencia)"
              >
                Abandonar torneo
              </button>
            )}
          </div>
        </div>

                {!inscripto && torneo.estado !== "Finalizado" ? (
          <section className="bo-card jg-aviso-inscripcion" style={{ marginBottom: "1.25rem" }}>
            <div>
              <p>Todavía no estás inscripto en este torneo. Solicitá tu ingreso para poder participar y cargar pronósticos.</p>
              {/* Clave ausente (sin sesión) = nada; null = gratis; número = monto + alias. */}
              {!torneo.publico && torneo.costoInscripcion === null && (
                <p style={{ margin: ".35rem 0 0", fontSize: ".85rem", fontWeight: 500, color: "var(--suave-claro)" }}>
                  Inscripción gratis
                </p>
              )}
              {!torneo.publico && typeof torneo.costoInscripcion === "number" && (
                <p style={{ margin: ".35rem 0 0", fontSize: ".85rem", fontWeight: 500, color: "var(--suave-claro)" }}>
                  Inscripción:{" "}
                  <strong style={{ color: "var(--carbon)" }}>
                    {formatearCostoInscripcion(torneo.costoInscripcion)}
                  </strong>
                  {torneo.aliasTransferencia && (
                    <>
                      {" · "}Alias para transferir:{" "}
                      <strong style={{ fontFamily: "monospace", color: "var(--carbon)" }}>
                        {torneo.aliasTransferencia}
                      </strong>{" "}
                      <button
                        type="button"
                        className="btn btn-outline-dark btn-sm"
                        onClick={() => copiarAlias(torneo.aliasTransferencia ?? "")}
                      >
                        Copiar alias
                      </button>
                    </>
                  )}
                </p>
              )}
            </div>
            {mensajeInscripcion && (
              <p className="bo-info-note" role="status">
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

            {/* TAB 2: Predicciones */}
            {tab === "Predicciones" && (
              <section className="bo-card fixture-card">
                <div className="bo-card-head">
                  <div>
                    <h2>Predicciones</h2>
                    <p className="bo-muted" style={{ margin: 0, fontSize: ".85rem" }}>
                      Ingresá tus marcadores antes del inicio de cada partido.
                    </p>
                  </div>
                </div>

                <div className="fixture-content">
                  {fixtureOrdenado.length > 0 && (
                    <div className="fixture-jornada-nav">
                      <button
                        type="button"
                        className="fixture-jornada-btn"
                        disabled={indiceFechaPredicciones <= 0}
                        onClick={() => cambiarFechaPredicciones(indiceFechaPredicciones - 1)}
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
                          onChange={(e) => cambiarFechaPredicciones(Number(e.target.value))}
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
                        onClick={() => cambiarFechaPredicciones(indiceFechaPredicciones + 1)}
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

                          const torneoFinalizado = torneo.estado === "Finalizado";
                          const pronosticosCerrados = torneoFinalizado || p.pronosticosAbiertos === false || p.jugado;
                          const puedePronosticar = !pronosticosCerrados;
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
                                            ? "¡Acertaste el ganador!"
                                            : "Fallado";
                                        return (
                                          <span
                                            style={{
                                              fontWeight: 700,
                                              color: pts > 0 ? "var(--exito)" : "var(--error)",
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
                                ) : pronosticosCerrados ? (
                                  <div style={{ textAlign: "center", fontSize: ".85rem" }}>
                                    <span className="bo-pill bo-pill-dark" style={{ marginRight: ".5rem" }}>
                                      Pronósticos cerrados
                                    </span>
                                    {pronosticoGuardado ? (
                                      <span className="bo-pill bo-pill-lima">✓ Tu pronóstico: {pronosticoGuardado.golesLocal} - {pronosticoGuardado.golesVisitante}</span>
                                    ) : (
                                      <span className="bo-muted">No llegaste a pronosticar</span>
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

            {/* TAB 3: Tabla de posiciones */}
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

            {/* TAB 5: Equipos del torneo (Solo lectura para jugadores) */}
            {tab === "Equipos" && (
              <section className="bo-card">
                <div className="bo-card-head">
                  <div>
                    <h2>Equipos del torneo ({equipos.length})</h2>
                    <p className="bo-muted" style={{ margin: 0, fontSize: ".85rem" }}>
                      Planteles que disputan este torneo.
                    </p>
                  </div>
                </div>

                <div className="bo-table-wrap">
                  <table className="bo-table">
                    <thead>
                      <tr>
                        <th>Equipo</th>
                        <th className="bo-th-action">Detalle</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cargandoEquipos ? (
                        <tr>
                          <td colSpan={2} className="bo-table-empty">
                            Cargando equipos...
                          </td>
                        </tr>
                      ) : (
                        equipos.map((eq) => (
                          <tr key={eq.id}>
                            <td>
                              <div className="bo-team-cell">
                                <Escudo src={eq.escudo} />
                                <span style={{ fontWeight: 600 }}>{eq.nombre}</span>
                              </div>
                            </td>
                            <td className="bo-table-action">
                              <button
                                type="button"
                                className="btn btn-outline-dark btn-sm"
                                onClick={() => setEquipoAbierto(eq)}
                              >
                                Ver plantel
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                      {!cargandoEquipos && equipos.length === 0 && (
                        <tr>
                          <td colSpan={2} className="bo-table-empty">
                            Todavía no hay equipos registrados en este torneo.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Pop-up modal: Detalle del equipo para jugadores */}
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

            <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.25rem" }}>
              <Escudo src={equipoAbierto.escudo} />
              <div>
                <h3 style={{ margin: 0 }}>{equipoAbierto.nombre}</h3>
                <p className="bo-muted" style={{ margin: 0, fontSize: ".85rem" }}>
                  {equipoAbierto.jugadores?.length || 0} jugador{(equipoAbierto.jugadores?.length || 0) === 1 ? "" : "es"}
                </p>
              </div>
            </div>

            <h4>Jugadores del equipo</h4>
            {equipoAbierto.jugadores && equipoAbierto.jugadores.length > 0 ? (
              <ul className="equipo-jugadores-lista">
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

      {/* Modal Confirmar Abandonar Torneo */}
      {modalAbandonar && (
        <div className="modal-overlay" onClick={() => !abandonando && setModalAbandonar(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar abandonar torneo"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 440 }}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              disabled={abandonando}
              onClick={() => setModalAbandonar(false)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <h3>¿Abandonar torneo?</h3>
            <p style={{ fontSize: ".92rem", color: "var(--suave-claro)", marginBottom: "1.2rem" }}>
              ¿Estás seguro de que querés abandonar el torneo <strong>&ldquo;{torneo?.nombre}&rdquo;</strong>?
            </p>
            <p style={{ fontSize: ".85rem", color: "var(--suave-claro)", marginBottom: "1.2rem", lineHeight: "1.4" }}>
              Dejarás de figurar en la tabla de posiciones y no podrás enviar nuevos pronósticos. Si el torneo sigue disponible, podrás volver a solicitar unirte más adelante.
            </p>

            {errorAbandonar && (
              <p className="bo-info-note bo-load-error" role="alert" style={{ marginBottom: "1rem" }}>
                {errorAbandonar}
              </p>
            )}

            <div className="modal-form-actions">
              <button
                type="button"
                className="btn btn-outline-dark"
                disabled={abandonando}
                onClick={() => setModalAbandonar(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={abandonando}
                onClick={handleConfirmarAbandonar}
              >
                {abandonando ? "Abandonando..." : "Sí, abandonar torneo"}
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
