"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getTorneoMock, calcularPozo, obtenerLinkInvitacionTorneo, type EstadoTorneo, type Equipo, type Fecha, type Goleador, type PartidoFixture, type PartidoPendiente } from "@/data/torneos";
import { buscarJugadores, JUGADORES, type Jugador } from "@/data/jugadores";
import { SUPERVISORES, type Supervisor } from "@/data/supervisores";
import { CopyIcon, TrashIcon, SearchIcon } from "@/components/BackofficeIcons";
import InscripcionesPendientes from "@/components/InscripcionesPendientes";
import { calcularTablaPosiciones } from "@/lib/posiciones";
import { calcularCierreTexto } from "@/lib/cierre";
import { pillVisibilidad } from "@/lib/estado-torneo";
import Paginacion from "@/components/Paginacion";
import { 
  apiListarSupervisores, 
  apiAsignarSupervisor, 
  apiBuscarUsuarioPorEmail,
  apiQuitarSupervisor, 
  apiListarPosiciones, 
  apiListarTorneos,
  apiListarParticipantes,
  apiEliminarParticipante,
  apiListarEquipos,
  apiCrearEquipo,
  apiEliminarEquipo,
  ApiError,
  apiListarPartidos,
  apiCrearPartido,
  apiEditarPartido,
  apiCargarResultado,
  apiFinalizarTorneo
} from "@/lib/api";
import type { StandingItem, ParticipanteItem } from "@/lib/types/torneos";
import { sanitizarMarcador, sanitizarTexto, MAX_LONGITUD_NOMBRE_EQUIPO, MAX_LONGITUD_BUSQUEDA } from "@/lib/validaciones";
import { mensajeDeError, MensajeError, useErrorModal, useToast } from "@/components/feedback/FeedbackProvider";
import { esIdDePartidoReal, partidosRestantesEnFecha, quitarPartidoDelFixture, useEliminarPartido } from "@/lib/eliminar-partido";

const DIAS_SEMANA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

function formatearFechaHora(valorDatetimeLocal: string) {
  const fecha = new Date(valorDatetimeLocal);
  const dia = String(fecha.getDate()).padStart(2, "0");
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const horaStr = `${String(fecha.getHours()).padStart(2, "0")}:${String(fecha.getMinutes()).padStart(2, "0")}`;

  // El cierre de pronósticos es 30 minutos antes del partido.
  const cierreFecha = new Date(fecha.getTime() - 30 * 60000);
  const cierreHora = `${String(cierreFecha.getHours()).padStart(2, "0")}:${String(cierreFecha.getMinutes()).padStart(2, "0")}`;
  const cierreDia = DIAS_SEMANA[cierreFecha.getDay()];

  return {
    fecha: `${dia}/${mes}`,
    hora: `${horaStr} Hs`,
    cierre: `Cierra ${cierreDia} ${cierreHora}`,
  };
}

type BorradorResultado = {
  golesLocal: string;
  golesVisitante: string;
  golesAsignadosLocal: string[];
  golesAsignadosVisitante: string[];
  mostrandoGoleadores: boolean;
  editando: boolean;
};

function borradorInicial(p: PartidoFixture): BorradorResultado {
  return {
    golesLocal: p.jugado ? String(p.golesLocal ?? 0) : "",
    golesVisitante: p.jugado ? String(p.golesVisitante ?? 0) : "",
    golesAsignadosLocal: (p.goleadores ?? []).filter((g) => g.equipoId === p.equipoLocalId).map((g) => g.jugador),
    golesAsignadosVisitante: (p.goleadores ?? [])
      .filter((g) => g.equipoId === p.equipoVisitanteId)
      .map((g) => g.jugador),
    mostrandoGoleadores: false,
    editando: false,
  };
}

function agruparGoleadores(goleadores: Goleador[], equipoId: string): [string, number][] {
  const delEquipo = goleadores.filter((g) => g.equipoId === equipoId);
  const conteo = new Map<string, number>();
  delEquipo.forEach((g) => conteo.set(g.jugador, (conteo.get(g.jugador) ?? 0) + 1));
  return Array.from(conteo.entries());
}

const TABS = [
  "Resumen",
  "Equipos",
  "Fixture",
  "Resultados",
  "Tabla de posiciones",
  "Participantes",
  "Supervisores",
  "Ranking de predicciones",
] as const;

type TabId = (typeof TABS)[number];

function slugTab(t: TabId) {
  if (t === "Tabla de posiciones") return "tabla-posiciones";
  if (t === "Ranking de predicciones") return "ranking-predicciones";
  return t.toLowerCase();
}

function tabDesdeParam(param: string | null): TabId {
  return TABS.find((t) => slugTab(t) === param) ?? "Resumen";
}

function pillClase(estado: EstadoTorneo) {
  if (estado === "En curso") return "bo-pill bo-pill-lima";
  if (estado === "Finalizado") return "bo-pill bo-pill-dark";
  return "bo-pill";
}

function StarAwardIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

type UsuarioPrediccion = {
  id: string;
  nombre: string;
  puntos: number;
};

const PREDICCIONES_MOCK: UsuarioPrediccion[] = [
  { id: "u1", nombre: "Lautaro Martinez", puntos: 50 },
  { id: "u2", nombre: "Jorge Campos", puntos: 43 },
  { id: "u3", nombre: "Juan Ramirez", puntos: 37 },
  { id: "u4", nombre: "Mateo Fernández", puntos: 31 },
  { id: "u5", nombre: "Franco Díaz", puntos: 28 },
  { id: "u6", nombre: "Tomás Ríos", puntos: 25 },
  { id: "u7", nombre: "Lucas Medina", puntos: 22 },
  { id: "u8", nombre: "Agustín Rolón", puntos: 19 },
];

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

export default function TorneoDetalle({ id }: { id: string }) {
  // Para un id del back (UUID) mandan siempre los datos del back; el mock es solo para ids de prueba.
  const torneoInicial = getTorneoMock(id);
  const [torneo, setTorneo] = useState<any>(torneoInicial ?? null);
  const [cargandoTorneo, setCargandoTorneo] = useState(!torneoInicial);

  useEffect(() => {
    if (torneoInicial) {
      setTorneo(torneoInicial);
      setCargandoTorneo(false);
      return;
    }

    let montado = true;
    setCargandoTorneo(true);

    apiListarTorneos({ soloMisTorneos: true })
      .then((res) => {
        if (!montado) return;
        const encontrado = res.data.find((t) => t.id === id);
        if (encontrado) {
          const torneoAdaptado = {
            id: encontrado.id,
            nombre: encontrado.nombre,
            deporte: encontrado.deporteNombre || "Fútbol",
            estado: (encontrado.estado === "finalizado" ? "Finalizado" : "En curso") as EstadoTorneo,
            jugadores: encontrado.cantidadParticipantes,
            pozo: "$0",
            publico: encontrado.visibilidad === "publico",
            visibilidad: encontrado.visibilidad,
            costoInscripcion: encontrado.costoInscripcion,
            aliasTransferencia: encontrado.aliasTransferencia,
            partidosPendientes: [],
            equipos: [],
            fixture: [],
            posiciones: [],
          };
          setTorneo(torneoAdaptado);
        }
      })
      .catch((err) => console.error("Error al buscar torneo en API:", err))
      .finally(() => {
        if (montado) setCargandoTorneo(false);
      });

    return () => {
      montado = false;
    };
  }, [id]);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // El tab activo siempre arranca en la primera pestaña ("Resumen") al entrar al torneo
  const [tab, setTabState] = useState<TabId>(() => tabDesdeParam(searchParams.get("tab")));

  // Si se entra a un torneo nuevo o se vuelve a entrar con URL limpia o sin tab, restablecer a Resumen
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    setTabState(tabDesdeParam(tabParam));
  }, [id, searchParams]);

  function setTab(t: TabId) {
    setTabState(t);
    const params = new URLSearchParams(searchParams.toString());
    if (t === "Resumen") {
      params.delete("tab");
    } else {
      params.set("tab", slugTab(t));
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const [equipoAbierto, setEquipoAbierto] = useState<Equipo | null>(null);
  const [equipos, setEquipos] = useState<Equipo[]>(torneo?.equipos ?? []);
  const [cargandoEquipos, setCargandoEquipos] = useState(false);
  const [paginaEquipos, setPaginaEquipos] = useState(1);
  const EQUIPOS_POR_PAGINA = 10;
  const [fixture, setFixture] = useState<Fecha[]>(torneo?.fixture ?? []);

  const cargarEquipos = () => {
    if (!id) return;
    setCargandoEquipos(true);
    apiListarEquipos(id)
      .then((data) => {
        const adaptados: Equipo[] = data.map((eq) => ({
          id: eq.id,
          nombre: eq.nombre,
          puntos: 0,
          jugadores: [],
        }));
        setEquipos(adaptados);
      })
      .catch((err) => console.error("Error al cargar equipos:", err))
      .finally(() => setCargandoEquipos(false));
  };

  useEffect(() => {
    cargarEquipos();
  }, [id]);

  const adaptarPartidos = (partidos: any[]): PartidoFixture[] => {
    return partidos.map((m) => {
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
        golesLocal: m.marcadorLocal ?? undefined,
        golesVisitante: m.marcadorVisitante ?? undefined,
      };
    });
  };

  const cargarPartidosFixture = async (jornada?: number) => {
    if (!id) return;
    try {
      const res = await apiListarPartidos(id, jornada);
      if (!res.data) return;
      const jornadaActual = res.meta.jornada;
      const partidosAdaptados = adaptarPartidos(res.data);

      const jornadasConPartidos = res.meta.jornadas.filter((j) => j.partidos > 0 || j.numero === 1);

      // Si no se especificó jornada (carga inicial), cargamos en paralelo el resto de las jornadas con partidos
      // para que la tabla de posiciones y resultados tengan todos los partidos disponibles
      let todasLasJornadas: Fecha[] = [];
      if (!jornada && jornadasConPartidos.length > 1) {
        const otrasJornadas = jornadasConPartidos.filter((j) => j.numero !== jornadaActual && j.partidos > 0);
        const resultadosOtras = await Promise.allSettled(
          otrasJornadas.map((j) => apiListarPartidos(id, j.numero))
        );

        todasLasJornadas = jornadasConPartidos.map((j) => {
          if (j.numero === jornadaActual) {
            return { numero: j.numero, partidos: partidosAdaptados };
          }
          const hallado = resultadosOtras.find(
            (r) => r.status === "fulfilled" && r.value.meta.jornada === j.numero
          );
          if (hallado && hallado.status === "fulfilled" && hallado.value.data) {
            return { numero: j.numero, partidos: adaptarPartidos(hallado.value.data) };
          }
          return { numero: j.numero, partidos: [] };
        });
      } else {
        // Si se pide una jornada puntual, actualizamos esa jornada en el fixture preservando las demás
        setFixture((prev) => {
          if (prev.length === 0) {
            return [{ numero: jornadaActual, partidos: partidosAdaptados }];
          }
          const existe = prev.some((f) => f.numero === jornadaActual);
          if (existe) {
            return prev.map((f) => (f.numero === jornadaActual ? { ...f, partidos: partidosAdaptados } : f));
          }
          return [...prev, { numero: jornadaActual, partidos: partidosAdaptados }];
        });
        const idx = fixtureOrdenado.findIndex((f) => f.numero === jornadaActual);
        if (idx !== -1) {
          setIndiceFechaFixture(idx);
          setIndiceFechaResultados(idx);
        }
        return;
      }

      if (todasLasJornadas.length === 0) {
        todasLasJornadas.push({ numero: 1, partidos: partidosAdaptados });
      }

      setFixture(todasLasJornadas);
      const idx = todasLasJornadas.findIndex((f) => f.numero === jornadaActual);
      if (idx !== -1) {
        setIndiceFechaFixture(idx);
        setIndiceFechaResultados(idx);
      }
    } catch (err) {
      console.warn("No se encontraron partidos para la jornada:", err);
    }
  };

  useEffect(() => {
    cargarPartidosFixture();
  }, [id]);

    // Estado de participantes reales traídos del backend
  const [participantes, setParticipantes] = useState<ParticipanteItem[]>([]);
  const [cargandoParticipantes, setCargandoParticipantes] = useState(false);
  const [totalParticipantes, setTotalParticipantes] = useState(0);
  const [totalPaginasParticipantes, setTotalPaginasParticipantes] = useState(1);
  const [busquedaParticipante, setBusquedaParticipante] = useState("");
  const [paginaParticipantes, setPaginaParticipantes] = useState(1);
  const JUGADORES_POR_PAGINA = 10;

  // Modal + toast para eliminar participante
  const [participanteAEliminar, setParticipanteAEliminar] = useState<ParticipanteItem | null>(null);
  const [errorBajaParticipante, setErrorBajaParticipante] = useErrorModal(participanteAEliminar);
  const [eliminandoParticipante, setEliminandoParticipante] = useState(false);
  const toast = useToast();


  const cargarParticipantes = () => {
    if (!torneo?.id) return;
    setCargandoParticipantes(true);
    const busquedaLimpia = sanitizarTexto(busquedaParticipante, MAX_LONGITUD_BUSQUEDA);
    apiListarParticipantes(torneo.id, {
      page: paginaParticipantes,
      limit: JUGADORES_POR_PAGINA,
      busqueda: busquedaLimpia || undefined,
    })
      .then((res) => {
        setParticipantes(res.data);
        setTotalParticipantes(res.meta.total);
        setTotalPaginasParticipantes(res.meta.totalPages || 1);
      })
      .catch((err) => console.error("Error al cargar participantes:", err))
      .finally(() => setCargandoParticipantes(false));
  };

  useEffect(() => {
    if (tab === "Participantes" || tab === "Equipos") {
      cargarParticipantes();
    }
  }, [torneo?.id, tab, paginaParticipantes, busquedaParticipante]);

  function handleCambioBusqueda(valor: string) {
    setBusquedaParticipante(valor);
    setPaginaParticipantes(1);
  }

  async function confirmarEliminarParticipante() {
    if (!participanteAEliminar || !torneo?.id) return;
    setEliminandoParticipante(true);
    try {
      await apiEliminarParticipante(torneo.id, participanteAEliminar.usuario.id);
      toast.exito(`Participante "${participanteAEliminar.usuario.nombre}" dado de baja`);
      setParticipanteAEliminar(null);
      cargarParticipantes();
    } catch (err: any) {
      setErrorBajaParticipante(mensajeDeError(err, "Error al dar de baja al participante"));
    } finally {
      setEliminandoParticipante(false);
    }
  }

  // Pozo dinámico calculado a partir del valor de inscripción y los participantes aceptados
  const pozoCalculado = useMemo(() => {
    return calcularPozo(torneo?.costoInscripcion, participantes.length);
  }, [torneo?.costoInscripcion, participantes.length]);

  // Partidos pendientes de cargar resultado calculados dinámicamente a partir del fixture
  const partidosPendientesCalculados = useMemo<PartidoPendiente[]>(() => {
    const pendientes: PartidoPendiente[] = [];
    fixture.forEach((f) => {
      f.partidos.forEach((p) => {
        if (!p.jugado) {
          const l = equipos.find((e) => e.id === p.equipoLocalId)?.nombre ?? "Local";
          const v = equipos.find((e) => e.id === p.equipoVisitanteId)?.nombre ?? "Visitante";
          pendientes.push({
            partido: `${l} vs ${v}`,
            fecha: `${p.fecha} · ${p.hora}`,
          });
        }
      });
    });
    return pendientes;
  }, [fixture, equipos]);

  function cambiarFechaFixture(nuevoIndice: number) {
    setIndiceFechaFixture(nuevoIndice);
    const jornadaDestino = fixtureOrdenado[nuevoIndice]?.numero;
    if (jornadaDestino) {
      cargarPartidosFixture(jornadaDestino);
    }
  }

  function cambiarFechaResultados(nuevoIndice: number) {
    setIndiceFechaResultados(nuevoIndice);
    const jornadaDestino = fixtureOrdenado[nuevoIndice]?.numero;
    if (jornadaDestino) {
      cargarPartidosFixture(jornadaDestino);
    }
  }
  // Fixture ordenado cronológicamente (Fecha 1 primero, Fecha 2 después, etc.)
  const fixtureOrdenado = useMemo(() => {
    return [...fixture].sort((a, b) => a.numero - b.numero);
  }, [fixture]);

  // Fecha por defecto: la primera con partidos pendientes; si ninguna tiene partidos o todas se jugaron, la Fecha 1 (índice 0)
  const indiceFechaPorDefecto = useMemo(() => {
    if (fixtureOrdenado.length === 0) return 0;
    const primeraPendiente = fixtureOrdenado.findIndex((f) => f.partidos.some((p) => !p.jugado));
    return primeraPendiente !== -1 ? primeraPendiente : 0;
  }, [fixtureOrdenado]);

  // Mantener actualizado el objeto torneo en memoria con la cantidad real, el pozo y los pendientes
  const [indiceFechaFixture, setIndiceFechaFixture] = useState(() => indiceFechaPorDefecto);
  const fechaActualFixture = fixtureOrdenado[indiceFechaFixture] ?? null;

  const [indiceFechaResultados, setIndiceFechaResultados] = useState(() => indiceFechaPorDefecto);
  const fechaActualResultados = fixtureOrdenado[indiceFechaResultados] ?? null;

  useEffect(() => {
    setIndiceFechaFixture(indiceFechaPorDefecto);
    setIndiceFechaResultados(indiceFechaPorDefecto);
  }, [indiceFechaPorDefecto]);

  // Si el fixture se achica (p. ej. se eliminó el último partido de la última fecha), no quedar fuera de rango.
  useEffect(() => {
    const maximo = Math.max(fixtureOrdenado.length - 1, 0);
    setIndiceFechaFixture((i) => Math.min(i, maximo));
    setIndiceFechaResultados((i) => Math.min(i, maximo));
  }, [fixtureOrdenado.length]);

  useEffect(() => {
    if (!torneo) return;
    torneo.jugadores = participantes.length;
    torneo.pozo = pozoCalculado;
    torneo.partidosPendientes = partidosPendientesCalculados;
  }, [torneo, participantes.length, pozoCalculado, partidosPendientesCalculados]);
  // Tabla de posiciones calculada automáticamente en tiempo real a partir de los partidos jugados en el fixture
  const tablaPosiciones = useMemo(() => {
    return calcularTablaPosiciones(equipos, fixture);
  }, [equipos, fixture]);
  // Listado de equipos ordenados alfabéticamente por nombre
  const equiposOrdenados = useMemo(() => {
    return [...equipos].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
  }, [equipos]);

  const totalPaginasEquipos = Math.ceil(equiposOrdenados.length / EQUIPOS_POR_PAGINA) || 1;
  const equiposPaginados = useMemo(() => {
    const inicio = (paginaEquipos - 1) * EQUIPOS_POR_PAGINA;
    return equiposOrdenados.slice(inicio, inicio + EQUIPOS_POR_PAGINA);
  }, [equiposOrdenados, paginaEquipos]);

  // Supervisores asignados a este torneo
  // Torneo real: los supervisores salen solo del back. Los datos de prueba quedan para los torneos demo.
  const [todosSupervisores, setTodosSupervisores] = useState<Supervisor[]>(() =>
    /^[0-9a-fA-F-]{36}$/.test(id) ? [] : SUPERVISORES
  );
  const [modalAsignarSupervisor, setModalAsignarSupervisor] = useState(false);
  const [emailSupervisor, setEmailSupervisor] = useState("");
  const [asignandoSupervisor, setAsignandoSupervisor] = useState(false);
  const [supervisorADesasignar, setSupervisorADesasignar] = useState<Supervisor | null>(null);
  const [errorDesasignar, setErrorDesasignar] = useErrorModal(supervisorADesasignar);
  const [errorSupervisor, setErrorSupervisor] = useState<string | null>(null);

  // Modal para finalizar el torneo
  const [modalFinalizar, setModalFinalizar] = useState(false);
  const [finalizandoTorneo, setFinalizandoTorneo] = useState(false);
  const [errorFinalizar, setErrorFinalizar] = useErrorModal(modalFinalizar);
  // Carga los supervisores reales si el torneo tiene UUID
  useEffect(() => {
    if (!torneo?.id) return;
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(torneo.id);
    if (esUUID) {
      apiListarSupervisores(torneo.id)
        .then((sups) => {
          const mapeados: Supervisor[] = sups.map((s) => ({
            id: s.usuarioId,
            nombre: s.apellido ? `${s.nombre} ${s.apellido}` : s.nombre,
            email: s.email,
            torneosIds: [torneo.id],
          }));
          setTodosSupervisores((prev) => {
            const filtrados = prev.filter((p) => !p.torneosIds.includes(torneo.id));
            return [...filtrados, ...mapeados];
          });
        })
        .catch((err) => console.error("Error al listar supervisores:", err));
    }
  }, [torneo?.id]);

  const supervisoresDelTorneo = useMemo(() => {
    return todosSupervisores.filter((s) => s.torneosIds.includes(torneo?.id ?? ""));
  }, [todosSupervisores, torneo?.id]);

  function abrirAsignarSupervisor() {
    setEmailSupervisor("");
    setErrorSupervisor(null);
    setModalAsignarSupervisor(true);
  }

  // El back asigna por id: se resuelve el usuario por su email exacto (GET /usuarios) y se asigna.
  async function handleAsignarSupervisor(e: React.FormEvent) {
    e.preventDefault();
    if (!torneo) return;
    const emailLimpio = emailSupervisor.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpio)) {
      setErrorSupervisor("Ingresá el email completo del usuario.");
      return;
    }
    if (!/^[0-9a-fA-F-]{36}$/.test(torneo.id)) {
      setErrorSupervisor("Los supervisores solo se pueden asignar a torneos reales.");
      return;
    }

    setErrorSupervisor(null);
    setAsignandoSupervisor(true);
    try {
      const usuario = await apiBuscarUsuarioPorEmail(emailLimpio);
      if (!usuario) {
        setErrorSupervisor("No hay ningún usuario activo registrado con ese email.");
        return;
      }
      const res = await apiAsignarSupervisor(torneo.id, { usuarioId: usuario.id });
      const nuevo: Supervisor = {
        id: res.usuarioId,
        nombre: res.apellido ? `${res.nombre} ${res.apellido}` : res.nombre,
        email: res.email,
        torneosIds: [torneo.id],
      };
      setTodosSupervisores((prev) => [...prev.filter((s) => s.id !== nuevo.id), nuevo]);
      toast.exito("Supervisor asignado con éxito");
      setModalAsignarSupervisor(false);
    } catch (err) {
      setErrorSupervisor(mensajeDeError(err, "Error al asignar supervisor"));
    } finally {
      setAsignandoSupervisor(false);
    }
  }

  function desasignarSupervisor(s: Supervisor) {
    setSupervisorADesasignar(s);
  }

  
  async function confirmarDesasignarSupervisor() {
    if (!torneo || !supervisorADesasignar) return;

    const esUUID = /^[0-9a-fA-F-]{36}$/.test(torneo.id);
    const usuarioEsUUID = /^[0-9a-fA-F-]{36}$/.test(supervisorADesasignar.id);

    if (esUUID && usuarioEsUUID) {
      try {
        await apiQuitarSupervisor(torneo.id, supervisorADesasignar.id);
      } catch (err: any) {
        setErrorDesasignar(mensajeDeError(err, "Error al quitar supervisor"));
        return;
      }
    }

    setTodosSupervisores((prev) =>
      prev.map((item) =>
        item.id === supervisorADesasignar.id
          ? { ...item, torneosIds: item.torneosIds.filter((tId) => tId !== torneo.id) }
          : item
      )
    );
    toast.exito(`Se quitó a ${supervisorADesasignar.nombre} del torneo`);
    setSupervisorADesasignar(null);
  }

  async function confirmarFinalizarTorneo() {
    if (!torneo?.id) return;
    setFinalizandoTorneo(true);
    setErrorFinalizar("");
    try {
      const esUUID = /^[0-9a-fA-F-]{36}$/.test(torneo.id);
      if (esUUID) {
        await apiFinalizarTorneo(torneo.id);
      }
      setTorneo((prev: any) => (prev ? { ...prev, estado: "Finalizado" } : prev));
      toast.exito("El torneo ha sido finalizado con éxito.");
      setModalFinalizar(false);
    } catch (err: any) {
      setErrorFinalizar(mensajeDeError(err, "No se pudo finalizar el torneo"));
    } finally {
      setFinalizandoTorneo(false);
    }
  }

  // Ranking de predicciones
  const cantidadGanadores: 1 | 2 | 3 = torneo?.cantidadGanadores ?? 3;
  const [posiciones, setPosiciones] = useState<StandingItem[]>([]);
  const [cargandoPosiciones, setCargandoPosiciones] = useState(false);
  const [busquedaRanking, setBusquedaRanking] = useState("");
  const [paginaRanking, setPaginaRanking] = useState(1);
  const FILAS_RANKING_POR_PAGINA = 15;

  useEffect(() => {
    if (tab !== "Ranking de predicciones") return;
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
  }, [id, tab, paginaRanking, busquedaRanking]);

  const totalPaginasRanking = Math.ceil(posiciones.length / FILAS_RANKING_POR_PAGINA) || 1;

  // Modal de "Nuevo equipo" / "Editar equipo" (comparten el mismo formulario).
  const [modoFormulario, setModoFormulario] = useState<"nuevo" | "editar" | null>(null);
  const [errorFormularioEquipo, setErrorFormularioEquipo] = useErrorModal(modoFormulario);
  const [equipoEditandoId, setEquipoEditandoId] = useState<string | null>(null);
  const [equipoAEliminar, setEquipoAEliminar] = useState<Equipo | null>(null);
  const [errorEliminarEquipo, setErrorEliminarEquipo] = useErrorModal(equipoAEliminar);

  const [nombreEquipo, setNombreEquipo] = useState("");
  const [escudoPreview, setEscudoPreview] = useState<string | undefined>(undefined);
  const [busquedaJugador, setBusquedaJugador] = useState("");
  const [seleccionados, setSeleccionados] = useState<Jugador[]>([]);

  const resultadosJugadores = useMemo(() => {
    // 1. IDs ya seleccionados en el formulario actual
    const seleccionadosIds = new Set(seleccionados.map((j) => j.id));

    // 2. Nombres de jugadores ya asignados a OTROS equipos del torneo
    const nombresEnOtrosEquipos = new Set<string>();
    equipos.forEach((eq) => {
      // Si estamos editando un equipo, no bloqueamos sus propios jugadores
      if (eq.id === equipoEditandoId) return;
      eq.jugadores.forEach((nombreJugador) => {
        nombresEnOtrosEquipos.add(nombreJugador.trim().toLowerCase());
      });
    });

    const busq = busquedaJugador.trim().toLowerCase();

    // Mapeamos los participantes reales del torneo al formato de jugador
    const listaParticipantes: Jugador[] = participantes.map((p) => ({
      id: p.usuario.id,
      nombre: p.usuario.nombre,
      apellido: p.usuario.apellido || "",
      equipo: "",
    }));

    return listaParticipantes.filter((j) => {
      // Si ya está en la lista de chips seleccionados del modal
      if (seleccionadosIds.has(j.id)) return false;

      // Si ya pertenece a otro equipo del torneo
      const nombreCompleto = `${j.nombre} ${j.apellido}`.trim().toLowerCase();
      if (nombresEnOtrosEquipos.has(nombreCompleto) || nombresEnOtrosEquipos.has(j.nombre.trim().toLowerCase())) {
        return false;
      }

      if (!busq) return true;
      return nombreCompleto.includes(busq);
    });
  }, [busquedaJugador, seleccionados, participantes, equipos, equipoEditandoId]);

  function resetFormularioEquipo() {
    setNombreEquipo("");
    setEscudoPreview(undefined);
    setBusquedaJugador("");
    setSeleccionados([]);
  }

  function abrirNuevoEquipo() {
    resetFormularioEquipo();
    setEquipoEditandoId(null);
    setModoFormulario("nuevo");
  }

  function abrirEditarEquipo(eq: Equipo) {
    setNombreEquipo(eq.nombre);
    setEscudoPreview(eq.escudo);
    setBusquedaJugador("");
    // Emparejamos los nombres guardados en el equipo con los participantes reales del torneo
    const seleccionadosIniciales: Jugador[] = eq.jugadores.map((nombreCompleto, i) => {
      const pReal = participantes.find((p) => {
        const nom = `${p.usuario.nombre} ${p.usuario.apellido || ""}`.trim();
        return nom === nombreCompleto || p.usuario.nombre === nombreCompleto;
      });
      if (pReal) {
        return {
          id: pReal.usuario.id,
          nombre: pReal.usuario.nombre,
          apellido: pReal.usuario.apellido || "",
          equipo: eq.nombre,
        };
      }
      return { id: `libre-${eq.id}-${i}`, nombre: nombreCompleto, apellido: "" };
    });
    setSeleccionados(seleccionadosIniciales);
    setEquipoEditandoId(eq.id);
    setModoFormulario("editar");
  }

  function cerrarFormularioEquipo() {
    setModoFormulario(null);
    setEquipoEditandoId(null);
    resetFormularioEquipo();
  }

  const [eliminandoEquipo, setEliminandoEquipo] = useState(false);

  async function confirmarEliminarEquipo() {
    if (!equipoAEliminar || eliminandoEquipo) return;
    const equipo = equipoAEliminar;
    setEliminandoEquipo(true);
    try {
      await apiEliminarEquipo(id, equipo.id);
      setEquipos((prev) => prev.filter((eq) => eq.id !== equipo.id));
      toast.exito(`Equipo "${equipo.nombre}" eliminado`);
      setEquipoAEliminar(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        // Otro gestor ya lo quitó: sincronizar la lista.
        toast.info("El equipo ya no está en el torneo");
        setEquipoAEliminar(null);
        cargarEquipos();
        return;
      }
      if (err instanceof ApiError && err.status === 409 && err.datos.motivo === "equipo_con_partidos") {
        const n = Number(err.datos.partidos) || 0;
        setErrorEliminarEquipo(
          `No se puede eliminar: el equipo juega ${n} ${n === 1 ? "partido" : "partidos"} en el fixture. ` +
            "Eliminá o editá esos partidos primero."
        );
        return;
      }
      if (err instanceof ApiError && err.status === 409 && err.datos.motivo === "torneo_finalizado") {
        setTorneo((prev: typeof torneo) => (prev ? { ...prev, estado: "Finalizado" } : prev));
      }
      setErrorEliminarEquipo(mensajeDeError(err, "No se pudo eliminar el equipo"));
    } finally {
      setEliminandoEquipo(false);
    }
  }

  function handleEscudoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setEscudoPreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  function agregarJugador(j: Jugador) {
    setSeleccionados((prev) => [...prev, j]);
  }

  function quitarJugador(id: string) {
    setSeleccionados((prev) => prev.filter((j) => j.id !== id));
  }

  function nombresJugadores(lista: Jugador[]) {
    return lista.map((j) => (j.apellido ? `${j.nombre} ${j.apellido}` : j.nombre));
  }

    async function handleSubmitEquipo(e: React.FormEvent) {
    e.preventDefault();
    const nombreLimpio = sanitizarTexto(nombreEquipo, MAX_LONGITUD_NOMBRE_EQUIPO);
    if (!nombreLimpio) return;

    if (modoFormulario === "editar" && equipoEditandoId) {
      const nuevosJugadores = nombresJugadores(seleccionados);
      setEquipos((prev) =>
        prev.map((eq) =>
          eq.id === equipoEditandoId
            ? {
                ...eq,
                nombre: nombreLimpio,
                escudo: escudoPreview,
                jugadores: nuevosJugadores,
              }
            : eq
        )
      );
      toast.exito("Equipo modificado con éxito");
      cerrarFormularioEquipo();
    } else {
      try {
        await apiCrearEquipo(id, { nombre: nombreLimpio });
        toast.exito("Equipo creado con éxito");
        cerrarFormularioEquipo();
        cargarEquipos();
      } catch (err: any) {
        setErrorFormularioEquipo(mensajeDeError(err, "Error al crear el equipo"));
      }
    }
  }

  function equipoPorId(idEquipo: string): Equipo | undefined {
    return equipos.find((e) => e.id === idEquipo);
  }

  // ---------- "Agregar partido" ----------
  const [modalPartidoAbierto, setModalPartidoAbierto] = useState(false);
  const [partidoEditandoId, setPartidoEditandoId] = useState<string | null>(null);
  const [plLocalId, setPlLocalId] = useState("");
  const [plVisitanteId, setPlVisitanteId] = useState("");
  const [plFechaNum, setPlFechaNum] = useState("nueva");
  const [plDatetime, setPlDatetime] = useState("");
  const [plError, setPlError] = useState<string | null>(null);

  function abrirNuevoPartido() {
    setPartidoEditandoId(null);
    setPlLocalId("");
    setPlVisitanteId("");
    // Por defecto sugerir la última fecha creada (la más alta) o "nueva"
    const ultimaFecha = fixture.length > 0 ? Math.max(...fixture.map((f) => f.numero)) : null;
    setPlFechaNum(ultimaFecha !== null ? String(ultimaFecha) : "nueva");
    setPlDatetime("");
    setPlError(null);
    setModalPartidoAbierto(true);
  }

  function abrirEditarPartido(p: PartidoFixture) {
    setPartidoEditandoId(p.id);
    setPlLocalId(p.equipoLocalId);
    setPlVisitanteId(p.equipoVisitanteId);
    setPlFechaNum(String(fechaActualFixture?.numero ?? 1));
    setPlDatetime("");
    setPlError(null);
    setModalPartidoAbierto(true);
  }

  function cerrarNuevoPartido() {
    setModalPartidoAbierto(false);
    setPartidoEditandoId(null);
  }

  function handleCrearPartido(e: React.FormEvent) {
    e.preventDefault();

    if (!plLocalId || !plVisitanteId) {
      setPlError("Elegí el equipo local y el visitante.");
      return;
    }
    if (plLocalId === plVisitanteId) {
      setPlError("El equipo local y el visitante no pueden ser el mismo.");
      return;
    }

    const fechaNumero =
      plFechaNum === "nueva"
        ? (fixture.length > 0 ? Math.max(...fixture.map((f) => f.numero)) + 1 : 1)
        : Number(plFechaNum);

    const fechaIso = plDatetime ? new Date(plDatetime).toISOString() : undefined;

    if (partidoEditandoId) {
      apiEditarPartido(id, partidoEditandoId, {
        localId: plLocalId,
        visitanteId: plVisitanteId,
        fecha: fechaIso,
      })
        .then(() => {
          toast.exito("Partido modificado con éxito");
          cerrarNuevoPartido();
          cargarPartidosFixture(fechaNumero);
        })
        .catch((err) => {
          setPlError(err.message || "Error al modificar el partido");
        });
      return;
    }

    if (!plDatetime) {
      setPlError("Elegí la fecha y hora del partido.");
      return;
    }

    apiCrearPartido(id, fechaNumero, {
      localId: plLocalId,
      visitanteId: plVisitanteId,
      fecha: new Date(plDatetime).toISOString(),
    })
      .then(() => {
        toast.exito("Partido creado con éxito");
        cerrarNuevoPartido();
        cargarPartidosFixture(fechaNumero);
      })
      .catch((err) => {
        setPlError(err.message || "Error al crear el partido");
      });
  }

  // ---------- Resultados ----------
  const [borradores, setBorradores] = useState<Record<string, BorradorResultado>>({});

  // ---------- Eliminar partido ----------
  const torneoFinalizado = torneo?.estado === "Finalizado";
  const { eliminarPartido, eliminandoId } = useEliminarPartido({
    torneoId: id,
    nombrePartido: (p) =>
      `${equipoPorId(p.equipoLocalId)?.nombre ?? "Local"} vs ${equipoPorId(p.equipoVisitanteId)?.nombre ?? "Visitante"}`,
    onEliminado: (p, numeroFecha) => {
      const quedan = partidosRestantesEnFecha(fixture, numeroFecha, p.id);
      setFixture((prev) => quitarPartidoDelFixture(prev, p.id));
      setBorradores((prev) => {
        if (!(p.id in prev)) return prev;
        const resto = { ...prev };
        delete resto[p.id];
        return resto;
      });
      // Si era el último de la fecha, el front oculta esa fecha: pedir la jornada por defecto.
      // La tabla de posiciones se vuelve a pedir sola al abrir su pestaña.
      cargarPartidosFixture(quedan > 0 ? numeroFecha : undefined);
    },
    onRecargarFecha: (numeroFecha) => cargarPartidosFixture(numeroFecha),
    onTorneoFinalizado: () => setTorneo((prev: typeof torneo) => (prev ? { ...prev, estado: "Finalizado" } : prev)),
  });

  function getBorrador(p: PartidoFixture): BorradorResultado {
    return borradores[p.id] ?? borradorInicial(p);
  }

  function actualizarBorrador(p: PartidoFixture, cambios: Partial<BorradorResultado>) {
    setBorradores((prev) => ({ ...prev, [p.id]: { ...(prev[p.id] ?? borradorInicial(p)), ...cambios } }));
  }

  function handleEditarResultado(p: PartidoFixture) {
    setBorradores((prev) => ({ ...prev, [p.id]: { ...borradorInicial(p), editando: true } }));
  }

  function handleGuardarClick(p: PartidoFixture) {
    const b = getBorrador(p);
    const nLocal = Number(b.golesLocal) || 0;
    const nVisitante = Number(b.golesVisitante) || 0;

    // Si todavía no se mostró la sección opcional de goleadores y hubo goles,
    // se la desplegamos para que puedan cargarlos si lo desean.
    if (!b.mostrandoGoleadores && (nLocal > 0 || nVisitante > 0)) {
      actualizarBorrador(p, { mostrandoGoleadores: true });
    } else {
      // Al hacer clic por segunda vez (o si es 0-0), se confirma directamente
      // la asignación de goleadores es opcional
      confirmarResultado(p);
    }
  }

    async function confirmarResultado(p: PartidoFixture) {
    const b = getBorrador(p);
    const nLocal = Number(b.golesLocal) || 0;
    const nVisitante = Number(b.golesVisitante) || 0;
    const goleadores: Goleador[] = [
      ...b.golesAsignadosLocal.map((jugador) => ({ jugador, equipoId: p.equipoLocalId })),
      ...b.golesAsignadosVisitante.map((jugador) => ({ jugador, equipoId: p.equipoVisitanteId })),
    ];

    const esUUID = /^[0-9a-fA-F-]{36}$/.test(p.id);
    if (esUUID && id) {
      try {
        await apiCargarResultado(id, p.id, {
          marcadorLocal: nLocal,
          marcadorVisitante: nVisitante,
        });
      } catch (err: any) {
        toast.error(mensajeDeError(err, "Error al guardar el resultado en el servidor"));
        return;
      }
    }

    setFixture((prev) => {
      const nueva = prev.map((f) => ({
        ...f,
        partidos: f.partidos.map((pp) =>
          pp.id === p.id
            ? { ...pp, jugado: true, golesLocal: nLocal, golesVisitante: nVisitante, goleadores }
            : pp
        ),
      }));
      if (torneo) {
        torneo.fixture = nueva;
      }
      return nueva;
    });
    toast.exito("Resultado guardado y ranking actualizado con éxito");
    setBorradores((prev) => {
      const copia = { ...prev };
      delete copia[p.id];
      return copia;
    });
  }

  if (cargandoTorneo) {
    return (
      <main className="bo-content wrap">
        <section className="bo-card" style={{ textAlign: "center", padding: "3rem" }}>
          <p className="bo-muted">Cargando torneo...</p>
        </section>
      </main>
    );
  }

  if (!torneo) {
    return (
      <main className="bo-content wrap">
        <p className="bo-breadcrumb">
          <Link href="/backoffice/torneos">Torneos</Link> / <strong>No encontrado</strong>
        </p>
        <section className="bo-card">
          <p className="bo-empty-note">
            No encontramos ese torneo. Puede que haya sido eliminado o que el enlace esté mal.
          </p>
          <Link href="/backoffice/torneos" className="btn btn-dark" style={{ marginTop: "1rem" }}>
            Volver al listado
          </Link>
        </section>
      </main>
    );
  }

  return (
    <>
      <main className="bo-content wrap torneo-detalle-content">
        <p className="bo-breadcrumb">
          <Link href="/backoffice/torneos" className="bo-breadcrumb-back">
            ← Torneos
          </Link>
        </p>

        <div className="torneo-head">
          <div style={{ display: "flex", alignItems: "center", gap: ".65rem", flexWrap: "wrap" }}>
            <h1>{torneo.nombre}</h1>
            {(() => {
              const vis = pillVisibilidad(torneo.publico);
              return <span className={vis.clase}>{vis.texto}</span>;
            })()}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: ".75rem" }}>
            <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
            {torneo.estado !== "Finalizado" && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setModalFinalizar(true)}
                title="Finalizar torneo de forma definitiva"
              >
                Finalizar torneo
              </button>
            )}
          </div>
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
                      toast.exito("¡Link del torneo copiado al portapapeles!");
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
                <span className="bo-kpi-number">{partidosPendientesCalculados.length}</span>
                <span className="bo-kpi-label">Partidos sin resultado cargado</span>
              </div>
              <div className="bo-kpi">
                <span className="bo-kpi-number">{pozoCalculado}</span>
                <span className="bo-kpi-label">Pozo total</span>
              </div>
              <div className="bo-kpi">
                <span className="bo-kpi-number">{participantes.length}</span>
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
                    </tr>
                  </thead>
                  <tbody>
                    {partidosPendientesCalculados.map((p, i) => (
                      <tr key={i}>
                        <td>{p.partido}</td>
                        <td>{p.fecha}</td>
                      </tr>
                    ))}
                    {partidosPendientesCalculados.length === 0 && (
                      <tr>
                        <td colSpan={2} className="bo-table-empty">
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

        {tab === "Equipos" && (
          <section className="bo-card">
            <div className="bo-card-head">
              <h2>Equipos</h2>
              {torneo.estado !== "Finalizado" && (
                <button type="button" className="btn btn-dark btn-sm" onClick={abrirNuevoEquipo}>
                  + Agregar equipo
                </button>
              )}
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
                  {equiposPaginados.map((eq) => (
                    <tr key={eq.id}>
                      <td>
                        <div className="bo-team-cell">
                          <Escudo src={eq.escudo} />
                          <span>{eq.nombre}</span>
                        </div>
                      </td>
                      <td className="bo-table-action">
                        <div className="bo-table-action-group" style={{ alignItems: "center" }}>
                          {torneo.estado !== "Finalizado" && (
                            <button
                              type="button"
                              className="btn btn-outline-dark btn-sm"
                              onClick={() => abrirEditarEquipo(eq)}
                            >
                              Editar
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-dark btn-sm"
                            onClick={() => setEquipoAbierto(eq)}
                          >
                            Ver equipo
                          </button>
                          {torneo.estado !== "Finalizado" && (
                            <button
                              type="button"
                              className="bo-icon-btn bo-icon-btn-danger"
                              style={{ width: "31px", height: "31px" }}
                              aria-label={`Eliminar equipo ${eq.nombre}`}
                              title="Eliminar equipo"
                              onClick={() => setEquipoAEliminar(eq)}
                            >
                              <TrashIcon />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {equipos.length === 0 && (
                    <tr>
                      <td colSpan={2} className="bo-table-empty">
                        Todavía no agregaste equipos a este torneo.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <Paginacion
              paginaActual={paginaEquipos}
              totalPaginas={totalPaginasEquipos}
              totalElementos={equiposOrdenados.length}
              porPagina={EQUIPOS_POR_PAGINA}
              onCambiarPagina={(pag) => setPaginaEquipos(pag)}
            />
          </section>
        )}

        {tab === "Fixture" && (
          <section className="bo-card fixture-card">
            <div className="bo-card-head">
              <h2>Fixture</h2>
              {torneo.estado !== "Finalizado" && (
                <button type="button" className="btn btn-dark btn-sm" onClick={abrirNuevoPartido}>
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
                    disabled={indiceFechaFixture <= 0}
                    onClick={() => cambiarFechaFixture(indiceFechaFixture - 1)}
                    aria-label="Fecha anterior"
                  >
                    ← Anterior
                  </button>

                  <div className="fixture-jornada-selector">
                    <span className="fixture-jornada-titulo">
                      Fecha {fechaActualFixture?.numero ?? 1} de {fixtureOrdenado.length}
                    </span>
                    <select
                      className="fixture-jornada-select"
                      value={indiceFechaFixture}
                      onChange={(e) => cambiarFechaFixture(Number(e.target.value))}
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
                    disabled={indiceFechaFixture >= fixtureOrdenado.length - 1}
                    onClick={() => cambiarFechaFixture(indiceFechaFixture + 1)}
                    aria-label="Fecha siguiente"
                  >
                    Siguiente →
                  </button>
                </div>
              )}

              {fechaActualFixture && (
                <div className="fixture-fecha">
                  <div className="fixture-fecha-head">Fecha {fechaActualFixture.numero}</div>

                  <ul className="fixture-partidos">
                    {fechaActualFixture.partidos.map((p) => {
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

                          <div className="fixture-estado" style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
                            {p.jugado ? (
                              <span className="bo-pill bo-pill-dark">Finalizado</span>
                            ) : (
                              <>
                                <span className="fixture-cierre-pill">{p.cierre}</span>
                                {torneo.estado !== "Finalizado" && (
                                  <div style={{ display: "flex", gap: ".25rem", marginLeft: ".25rem" }}>
                                    <button
                                      type="button"
                                      className="resultado-editar-btn"
                                      title="Editar partido"
                                      aria-label="Editar partido"
                                      onClick={() => abrirEditarPartido(p)}
                                    >
                                      <svg viewBox="0 0 24 24" aria-hidden="true">
                                        <path d="M4 20h4L19.5 8.5a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4 16v4z" />
                                        <path d="M13.5 6.5l3 3" />
                                      </svg>
                                    </button>
                                    {!torneoFinalizado && esIdDePartidoReal(p.id) && (
                                      <button
                                        type="button"
                                        className="resultado-editar-btn"
                                        style={{ color: "var(--error)" }}
                                        title="Eliminar partido"
                                        aria-label={`Eliminar ${local?.nombre ?? "Local"} vs ${visitante?.nombre ?? "Visitante"}`}
                                        disabled={eliminandoId === p.id}
                                        aria-busy={eliminandoId === p.id}
                                        onClick={() => eliminarPartido(p, fechaActualFixture.numero)}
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
              )}

              {fixtureOrdenado.length === 0 && (
                <p className="bo-empty-note">Todavía no se cargó el fixture de este torneo.</p>
              )}
            </div>
          </section>
        )}

        {tab === "Resultados" && (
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
                    disabled={indiceFechaResultados <= 0}
                    onClick={() => cambiarFechaResultados(indiceFechaResultados - 1)}
                    aria-label="Fecha anterior"
                  >
                    ← Anterior
                  </button>

                  <div className="fixture-jornada-selector">
                    <span className="fixture-jornada-titulo">
                      Fecha {fechaActualResultados?.numero ?? 1} de {fixtureOrdenado.length}
                    </span>
                    <select
                      className="fixture-jornada-select"
                      value={indiceFechaResultados}
                      onChange={(e) => cambiarFechaResultados(Number(e.target.value))}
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
                    disabled={indiceFechaResultados >= fixtureOrdenado.length - 1}
                    onClick={() => cambiarFechaResultados(indiceFechaResultados + 1)}
                    aria-label="Fecha siguiente"
                  >
                    Siguiente →
                  </button>
                </div>
              )}

              {fechaActualResultados && (
                <div className="fixture-fecha">
                  <div className="fixture-fecha-head">Fecha {fechaActualResultados.numero}</div>

                  <ul className="fixture-partidos">
                    {fechaActualResultados.partidos.map((p) => {
                      const local = equipoPorId(p.equipoLocalId);
                      const visitante = equipoPorId(p.equipoVisitanteId);
                      const b = getBorrador(p);
                      const estaEditando = !p.jugado || b.editando;
                      const nLocal = Number(b.golesLocal) || 0;
                      const nVisitante = Number(b.golesVisitante) || 0;
                      const puedeGuardar =
                        b.golesLocal !== "" &&
                        b.golesVisitante !== "";
                      const textoBoton = b.mostrandoGoleadores || (nLocal === 0 && nVisitante === 0)
                        ? "Confirmar resultado"
                        : "Guardar";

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
                                      actualizarBorrador(p, {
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
                            </div>

                            <div className="resultado-equipo resultado-equipo-visitante">
                              <span>{visitante?.nombre ?? "Equipo"}</span>
                              <Escudo src={visitante?.escudo} />
                            </div>
                          </div>

                          <div className="resultado-accion">
                            {estaEditando && torneo.estado !== "Finalizado" ? (
                              <button
                                type="button"
                                className="btn btn-lime btn-sm"
                                disabled={!puedeGuardar}
                                onClick={() => handleGuardarClick(p)}
                              >
                                {textoBoton}
                              </button>
                            ) : (
                              <>
                                <span className="bo-pill bo-pill-lima">Guardado</span>
                                {torneo.estado !== "Finalizado" && (
                                  <button
                                    type="button"
                                    className="resultado-editar-btn"
                                    aria-label="Editar resultado"
                                    onClick={() => handleEditarResultado(p)}
                                  >
                                    <svg viewBox="0 0 24 24" aria-hidden="true">
                                      <path d="M4 20h4L19.5 8.5a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4 16v4z" />
                                      <path d="M13.5 6.5l3 3" />
                                    </svg>
                                  </button>
                                )}
                              </>
                            )}
                          </div>

                          {estaEditando && b.mostrandoGoleadores && (nLocal > 0 || nVisitante > 0) && (
                            <div className="resultado-goleadores-pick">
                              {nLocal > 0 && (
                                <div className="resultado-goleadores-col">
                                  <h6>Goles de {local?.nombre}</h6>
                                  {(local?.jugadores ?? []).length > 0 ? (
                                    <div className="jugador-resultados resultado-goleadores-roster">
                                      {local!.jugadores.map((nombreJugador) => (
                                        <button
                                          key={nombreJugador}
                                          type="button"
                                          className="jugador-resultado-row"
                                          onClick={() =>
                                            actualizarBorrador(p, {
                                              golesAsignadosLocal: [...b.golesAsignadosLocal, nombreJugador],
                                            })
                                          }
                                        >
                                          <span>{nombreJugador}</span>
                                          <span className="jugador-add-ic" aria-hidden="true">
                                            +
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="bo-empty-note">Este equipo no tiene jugadores cargados.</p>
                                  )}
                                  {b.golesAsignadosLocal.length > 0 && (
                                    <ul className="jugador-chip-list">
                                      {b.golesAsignadosLocal.map((nombreJugador, i) => (
                                        <li key={i} className="jugador-chip">
                                          {nombreJugador}
                                          <button
                                            type="button"
                                            aria-label={`Quitar gol de ${nombreJugador}`}
                                            onClick={() =>
                                              actualizarBorrador(p, {
                                                golesAsignadosLocal: b.golesAsignadosLocal.filter(
                                                  (_, idx) => idx !== i
                                                ),
                                              })
                                            }
                                          >
                                            ×
                                          </button>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                  <p className="resultado-goleadores-conteo">
                                    {b.golesAsignadosLocal.length} / {nLocal} goles asignados
                                    {b.golesAsignadosLocal.length < nLocal && (
                                      <span style={{ color: "var(--error)", marginLeft: ".4rem", fontWeight: 700 }}>
                                        (Faltan {nLocal - b.golesAsignadosLocal.length})
                                      </span>
                                    )}
                                  </p>
                                </div>
                              )}

                              {nVisitante > 0 && (
                                <div className="resultado-goleadores-col">
                                  <h6>Goles de {visitante?.nombre}</h6>
                                  {(visitante?.jugadores ?? []).length > 0 ? (
                                    <div className="jugador-resultados resultado-goleadores-roster">
                                      {visitante!.jugadores.map((nombreJugador) => (
                                        <button
                                          key={nombreJugador}
                                          type="button"
                                          className="jugador-resultado-row"
                                          onClick={() =>
                                            actualizarBorrador(p, {
                                              golesAsignadosVisitante: [
                                                ...b.golesAsignadosVisitante,
                                                nombreJugador,
                                              ],
                                            })
                                          }
                                        >
                                          <span>{nombreJugador}</span>
                                          <span className="jugador-add-ic" aria-hidden="true">
                                            +
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="bo-empty-note">Este equipo no tiene jugadores cargados.</p>
                                  )}
                                  {b.golesAsignadosVisitante.length > 0 && (
                                    <ul className="jugador-chip-list">
                                      {b.golesAsignadosVisitante.map((nombreJugador, i) => (
                                        <li key={i} className="jugador-chip">
                                          {nombreJugador}
                                          <button
                                            type="button"
                                            aria-label={`Quitar gol de ${nombreJugador}`}
                                            onClick={() =>
                                              actualizarBorrador(p, {
                                                golesAsignadosVisitante: b.golesAsignadosVisitante.filter(
                                                  (_, idx) => idx !== i
                                                ),
                                              })
                                            }
                                          >
                                            ×
                                          </button>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                  <p className="resultado-goleadores-conteo">
                                    {b.golesAsignadosVisitante.length} / {nVisitante} goles asignados
                                    {b.golesAsignadosVisitante.length < nVisitante && (
                                      <span style={{ color: "var(--error)", marginLeft: ".4rem", fontWeight: 700 }}>
                                        (Faltan {nVisitante - b.golesAsignadosVisitante.length})
                                      </span>
                                    )}
                                  </p>
                                </div>
                              )}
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
        )}

                {tab === "Participantes" && (
  <>
    {/* Solo mostramos la sección de solicitudes pendientes si el torneo es privado */}
    {!(torneo.publico ?? true) && (
      <InscripcionesPendientes
        torneoId={torneo.id}
        onAceptar={(ins) => {
          cargarParticipantes();
          toast.exito(`Inscripción de ${ins.nombre} aceptada`);
        }}
        onRechazar={(ins) => {
          toast.exito(`Inscripción de ${ins.nombre} rechazada`);
        }}
      />
    )}

    <section className="bo-card">
      <div className="bo-card-head" style={{ flexWrap: "wrap", gap: ".75rem" }}>
        <div>
          <h2>Participantes ({totalParticipantes})</h2>
          <p className="bo-muted">
            Jugadores inscriptos y confirmados en este torneo.
          </p>
        </div>
        <div className="bo-search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
          <input
            type="search"
            placeholder="Buscar por nombre o email..."
            value={busquedaParticipante}
            onChange={(e) => handleCambioBusqueda(e.target.value)}
          />
        </div>
      </div>

      <div className="bo-table-wrap">
        <table className="bo-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Participante</th>
              <th>Email</th>
              <th>Rol / Rol Torneo</th>
              <th>Puntos</th>
              <th className="bo-th-action">Acción</th>
            </tr>
          </thead>
          <tbody>
            {cargandoParticipantes ? (
              <tr>
                <td colSpan={6} className="bo-table-empty">
                  Cargando participantes...
                </td>
              </tr>
            ) : (
              participantes.map((item, i) => {
                const indice = (paginaParticipantes - 1) * JUGADORES_POR_PAGINA + i + 1;
                const nombreCompleto = `${item.usuario.nombre} ${item.usuario.apellido || ""}`.trim();
                return (
                  <tr key={item.usuario.id}>
                    <td>{indice}</td>
                    <td className="bo-cell-title">{nombreCompleto}</td>
                    <td>{item.usuario.email}</td>
                    <td>
                      {item.esOrganizador ? (
                        <span className="bo-pill bo-pill-dorado">Organizador</span>
                      ) : item.esSupervisor ? (
                        <span className="bo-pill bo-pill-info">Supervisor</span>
                      ) : (
                        <span className="bo-pill bo-pill-gris">Jugador</span>
                      )}
                    </td>
                    <td>{item.puntos} pts</td>
                    <td className="bo-table-action">
                      {!item.esOrganizador && torneo.estado !== "Finalizado" && (
                        <button
                          type="button"
                          className="bo-icon-btn bo-icon-btn-danger"
                          onClick={() => setParticipanteAEliminar(item)}
                          title={`Dar de baja a ${nombreCompleto}`}
                          aria-label={`Dar de baja a ${nombreCompleto}`}
                        >
                          <TrashIcon />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
            {!cargandoParticipantes && participantes.length === 0 && (
              <tr>
                <td colSpan={6} className="bo-table-empty">
                  {busquedaParticipante
                    ? "No se encontraron participantes que coincidan con la búsqueda."
                    : "No hay participantes inscriptos en este torneo."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Paginacion
        paginaActual={paginaParticipantes}
        totalPaginas={totalPaginasParticipantes}
        totalElementos={totalParticipantes}
        porPagina={JUGADORES_POR_PAGINA}
        onCambiarPagina={(pag) => setPaginaParticipantes(pag)}
      />
    </section>
  </>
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

        {tab === "Supervisores" && (
          <section className="bo-card">
            <div className="bo-card-head">
              <h2>Supervisores asignados ({supervisoresDelTorneo.length})</h2>
              {torneo.estado !== "Finalizado" && (
                <button
                  type="button"
                  className="btn btn-dark btn-sm"
                  onClick={abrirAsignarSupervisor}
                >
                  + Asignar supervisor
                </button>
              )}
            </div>
            <div className="bo-table-wrap">
              <table className="bo-table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Email</th>
                    <th aria-hidden="true"></th>
                  </tr>
                </thead>
                <tbody>
                  {supervisoresDelTorneo.map((s) => (
                    <tr key={s.id}>
                      <td style={{ fontWeight: 600 }}>{s.nombre}</td>
                      <td className="bo-muted">{s.email}</td>
                      <td className="bo-table-action">
                        {torneo.estado !== "Finalizado" && (
                          <button
                            type="button"
                            className="bo-icon-btn bo-icon-btn-danger"
                            aria-label={`Quitar supervisor ${s.nombre}`}
                            title="Eliminar del torneo"
                            onClick={() => desasignarSupervisor(s)}
                          >
                            <TrashIcon />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {supervisoresDelTorneo.length === 0 && (
                    <tr>
                      <td colSpan={3} className="bo-table-empty">
                        Todavía no hay supervisores asignados a este torneo.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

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
                  {cantidadGanadores === 1
                    ? "Solo al primero (1 ganador)"
                    : cantidadGanadores === 2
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
                  placeholder="Buscar participante por nombre…"
                  aria-label="Buscar participante en el ranking"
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

      {modoFormulario && (
        <div className="modal-overlay" onClick={cerrarFormularioEquipo}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label={modoFormulario === "editar" ? "Editar equipo" : "Nuevo equipo"}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="modal-close" aria-label="Cerrar" onClick={cerrarFormularioEquipo}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <h3>{modoFormulario === "editar" ? "Editar equipo" : "Nuevo equipo"}</h3>

            <form onSubmit={handleSubmitEquipo}>
              <div className="bo-field">
                <label htmlFor="eq-nombre">Nombre del equipo</label>
                <input
                  id="eq-nombre"
                  className="bo-input"
                  type="text"
                  value={nombreEquipo}
                  onChange={(e) => setNombreEquipo(e.target.value.slice(0, MAX_LONGITUD_NOMBRE_EQUIPO))}
                  maxLength={MAX_LONGITUD_NOMBRE_EQUIPO}
                  placeholder="Ej: Los Pibes FC"
                  required
                />
              </div>

              <div className="bo-field">
                <label>Escudo</label>
                <div className="escudo-uploader">
                  <Escudo src={escudoPreview} size="lg" />
                  <div className="escudo-uploader-actions">
                    <label className="btn btn-outline-dark btn-sm escudo-upload-btn">
                      {escudoPreview ? "Cambiar imagen" : "Subir imagen"}
                      <input type="file" accept="image/*" hidden onChange={handleEscudoChange} />
                    </label>
                    {escudoPreview && (
                      <button
                        type="button"
                        className="btn-text-danger"
                        onClick={() => setEscudoPreview(undefined)}
                      >
                        Quitar imagen
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="bo-field">
                <label htmlFor="eq-buscar-jugador">Jugadores</label>

                {seleccionados.length > 0 && (
                  <ul className="jugador-chip-list">
                    {seleccionados.map((j) => (
                      <li key={j.id} className="jugador-chip">
                        {j.apellido ? `${j.nombre} ${j.apellido}` : j.nombre}
                        <button
                          type="button"
                          aria-label={`Quitar a ${j.nombre}${j.apellido ? ` ${j.apellido}` : ""}`}
                          onClick={() => quitarJugador(j.id)}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="bo-search jugador-search">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="M21 21l-4.3-4.3" />
                  </svg>
                  <input
                    id="eq-buscar-jugador"
                    type="search"
                    value={busquedaJugador}
                    onChange={(e) => setBusquedaJugador(e.target.value)}
                    placeholder="Buscar por nombre y apellido…"
                  />
                </div>

                <div className="jugador-resultados">
                  {resultadosJugadores.map((j) => (
                    <button
                      key={j.id}
                      type="button"
                      className="jugador-resultado-row"
                      onClick={() => agregarJugador(j)}
                    >
                      <span>
                        {j.nombre} {j.apellido}
                      </span>
                      <span className="jugador-add-ic" aria-hidden="true">
                        +
                      </span>
                    </button>
                  ))}
                  {resultadosJugadores.length === 0 && (
                    <p className="bo-empty-note">No encontramos jugadores con ese nombre.</p>
                  )}
                </div>
              </div>

              <MensajeError mensaje={errorFormularioEquipo} />
              <button type="submit" className="btn btn-dark btn-block" style={{ marginTop: ".5rem" }}>
                {modoFormulario === "editar" ? "Guardar cambios" : "Crear equipo"}
              </button>
            </form>
          </div>
        </div>
      )}

      {modalPartidoAbierto && (
        <div className="modal-overlay" onClick={cerrarNuevoPartido}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label={partidoEditandoId ? "Editar partido" : "Agregar partido"}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="modal-close" aria-label="Cerrar" onClick={cerrarNuevoPartido}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <h3>{partidoEditandoId ? "Editar partido" : "Agregar partido"}</h3>

            <form onSubmit={handleCrearPartido}>
              <div className="bo-field">
                <label htmlFor="pl-local">Equipo local</label>
                <select
                  id="pl-local"
                  className="bo-input"
                  value={plLocalId}
                  onChange={(e) => setPlLocalId(e.target.value)}
                >
                  <option value="">Elegí un equipo…</option>
                  {equipos.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bo-field">
                <label htmlFor="pl-visitante">Equipo visitante</label>
                <select
                  id="pl-visitante"
                  className="bo-input"
                  value={plVisitanteId}
                  onChange={(e) => setPlVisitanteId(e.target.value)}
                >
                  <option value="">Elegí un equipo…</option>
                  {equipos.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bo-field">
                <label htmlFor="pl-fecha-num">Fecha</label>
                <select
                  id="pl-fecha-num"
                  className="bo-input"
                  value={plFechaNum}
                  onChange={(e) => setPlFechaNum(e.target.value)}
                  disabled={!!partidoEditandoId}
                >
                  {fixture.map((f) => (
                    <option key={f.numero} value={f.numero}>
                      Fecha {f.numero}
                    </option>
                  ))}
                  <option value="nueva">+ Nueva fecha</option>
                </select>
              </div>

              <div className="bo-field">
                <label htmlFor="pl-datetime">
                  Fecha y hora {partidoEditandoId ? "(opcional si no cambia)" : ""}
                </label>
                <input
                  id="pl-datetime"
                  className="bo-input"
                  type="datetime-local"
                  value={plDatetime}
                  onChange={(e) => setPlDatetime(e.target.value)}
                  required={!partidoEditandoId}
                />
              </div>

              <MensajeError mensaje={plError} />


              <div className="modal-form-actions">
                <button type="button" className="btn btn-outline-dark" onClick={cerrarNuevoPartido}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-dark">
                  {partidoEditandoId ? "Guardar cambios" : "Guardar partido"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {modalAsignarSupervisor && (
        <div className="modal-overlay" onClick={() => setModalAsignarSupervisor(false)}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label="Asignar supervisor"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setModalAsignarSupervisor(false)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <h3>Asignar supervisor</h3>
            <p className="bo-muted" style={{ marginTop: "-.5rem", marginBottom: "1.2rem", fontSize: ".88rem" }}>
              Ingresá el email de un usuario registrado para permitirle gestionar y cargar resultados en este torneo.
            </p>

            <form onSubmit={handleAsignarSupervisor} noValidate>
              <div className="bo-field">
                <label htmlFor="supervisor-email">Email del usuario</label>
                <input
                  id="supervisor-email"
                  className="bo-input"
                  type="email"
                  value={emailSupervisor}
                  onChange={(e) => setEmailSupervisor(e.target.value)}
                  placeholder="Ej: usuario@gmail.com"
                  aria-invalid={Boolean(errorSupervisor)}
                  autoFocus
                />
                <p className="bo-field-hint">
                  Se busca el email completo, tal cual. Un usuario puede supervisar un solo torneo.
                </p>
              </div>

              <MensajeError mensaje={errorSupervisor} />

              <div className="modal-form-actions" style={{ marginTop: "1.2rem" }}>
                <button
                  type="button"
                  className="btn btn-outline-dark"
                  onClick={() => setModalAsignarSupervisor(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-dark" disabled={asignandoSupervisor}>
                  {asignandoSupervisor ? "Asignando..." : "Asignar al torneo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: confirmar eliminación de equipo */}
      {equipoAEliminar && (
        <div className="modal-overlay" onClick={() => setEquipoAEliminar(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Eliminar equipo"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setEquipoAEliminar(null)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <h3>Eliminar equipo</h3>
            <p>
              ¿Estás seguro de que querés eliminar el equipo <strong>{equipoAEliminar.nombre}</strong> de este
              torneo? Esta acción no se puede deshacer.
            </p>
            <MensajeError mensaje={errorEliminarEquipo} />
            <div className="modal-form-actions">
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => setEquipoAEliminar(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmarEliminarEquipo}
                disabled={eliminandoEquipo}
              >
                {eliminandoEquipo ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: confirmar eliminación de participante */}
      {participanteAEliminar && (
        <div className="modal-overlay" onClick={() => setParticipanteAEliminar(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Dar de baja participante"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setParticipanteAEliminar(null)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <h3>¿Dar de baja participante?</h3>
            <p>
              Estás por dar de baja a{" "}
              <strong>
                {participanteAEliminar.usuario.nombre} {participanteAEliminar.usuario.apellido || ""}
              </strong>{" "}
              ({participanteAEliminar.usuario.email}) del torneo.
            </p>
            <MensajeError mensaje={errorBajaParticipante} />
            <div className="modal-form-actions">
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => setParticipanteAEliminar(null)}
                disabled={eliminandoParticipante}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmarEliminarParticipante}
                disabled={eliminandoParticipante}
              >
                {eliminandoParticipante ? "Dando de baja..." : "Dar de baja"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: confirmar desasignación de supervisor */}
      {supervisorADesasignar && (
        <div className="modal-overlay" onClick={() => setSupervisorADesasignar(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Quitar supervisor"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setSupervisorADesasignar(null)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <h3>Quitar supervisor</h3>
            <p>
              ¿Seguro que querés quitar a <strong>{supervisorADesasignar.nombre}</strong> como
              supervisor de este torneo?
            </p>
            <MensajeError mensaje={errorDesasignar} />
            <div className="modal-form-actions">
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => setSupervisorADesasignar(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmarDesasignarSupervisor}
              >
                Quitar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: confirmar finalización del torneo */}
      {modalFinalizar && (
        <div className="modal-overlay" onClick={() => !finalizandoTorneo && setModalFinalizar(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Finalizar torneo"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 460 }}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              disabled={finalizandoTorneo}
              onClick={() => setModalFinalizar(false)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <h3>¿Finalizar torneo?</h3>
            <p style={{ fontSize: ".92rem", color: "var(--suave-claro)", marginBottom: "1.2rem" }}>
              ¿Estás seguro de que querés marcar el torneo <strong>&ldquo;{torneo?.nombre}&rdquo;</strong> como finalizado?
            </p>
            <div
              style={{
                background: "var(--offwhite)",
                border: "1px solid var(--gris)",
                borderRadius: "8px",
                padding: ".75rem .9rem",
                fontSize: ".83rem",
                color: "var(--carbon)",
                marginBottom: "1.25rem",
                lineHeight: "1.4",
              }}
            >
              <strong>Atención:</strong> Esta acción es definitiva e irreversible. No se podrán cargar más resultados, se cerrarán los pronósticos y solicitudes pendientes, y el torneo quedará archivado como terminado.
            </div>

            <MensajeError mensaje={errorFinalizar} />

            <div className="modal-form-actions">
              <button
                type="button"
                className="btn btn-outline-dark"
                disabled={finalizandoTorneo}
                onClick={() => setModalFinalizar(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={finalizandoTorneo}
                onClick={confirmarFinalizarTorneo}
              >
                {finalizandoTorneo ? "Finalizando..." : "Sí, finalizar torneo"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast de confirmación */}
    </>
  );
}