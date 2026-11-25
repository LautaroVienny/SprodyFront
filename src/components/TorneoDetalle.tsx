"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getTorneo, calcularPozo, obtenerLinkInvitacionTorneo, type EstadoTorneo, type Equipo, type Fecha, type Goleador, type PartidoFixture, type PartidoPendiente } from "@/data/torneos";
import { buscarJugadores, JUGADORES, type Jugador } from "@/data/jugadores";
import { SUPERVISORES, type Supervisor } from "@/data/supervisores";
import { CopyIcon, TrashIcon } from "@/components/BackofficeIcons";
import InscripcionesPendientes from "@/components/InscripcionesPendientes";
import { calcularTablaPosiciones } from "@/lib/posiciones";
import { pillVisibilidad } from "@/lib/estado-torneo";
import Paginacion from "@/components/Paginacion";
import { apiListarSupervisores, apiAsignarSupervisor, apiQuitarSupervisor } from "@/lib/api";
import { sanitizarMarcador } from "@/lib/validaciones";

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
  const torneo = getTorneo(id);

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
  const [paginaEquipos, setPaginaEquipos] = useState(1);
  const EQUIPOS_POR_PAGINA = 10;
  const [fixture, setFixture] = useState<Fecha[]>(torneo?.fixture ?? []);

  // Estado de jugadores inscriptos al torneo (participantes)
  const [participantes, setParticipantes] = useState<string[]>(() => {
    // Solo mostramos jugadores que ya están asignados a equipos del torneo.
    // Los torneos recién creados arrancan sin participantes; los acepta el admin manualmente.
    const todosDeEquipos = (torneo?.equipos ?? []).flatMap((e) => e.jugadores);
    return Array.from(new Set(todosDeEquipos));
  });
  const [busquedaParticipante, setBusquedaParticipante] = useState("");
  const [paginaParticipantes, setPaginaParticipantes] = useState(1);
  const JUGADORES_POR_PAGINA = 10;

  // Modal + toast para eliminar participante
  const [jugadorAEliminar, setJugadorAEliminar] = useState<string | null>(null);
  const [toastMensaje, setToastMensaje] = useState("");

  useEffect(() => {
    if (!toastMensaje) return;
    const t = setTimeout(() => setToastMensaje(""), 3000);
    return () => clearTimeout(t);
  }, [toastMensaje]);

  const participantesFiltrados = useMemo(() => {
    const q = busquedaParticipante.trim().toLowerCase();
    const filtrados = q ? participantes.filter((p) => p.toLowerCase().includes(q)) : [...participantes];
    return filtrados.sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
  }, [busquedaParticipante, participantes]);

  // Al cambiar la búsqueda, reseteamos automáticamente la página a 1
  function handleCambioBusqueda(valor: string) {
    setBusquedaParticipante(valor);
    setPaginaParticipantes(1);
  }

  const totalPaginasParticipantes = Math.ceil(participantesFiltrados.length / JUGADORES_POR_PAGINA) || 1;
  const participantesPaginados = useMemo(() => {
    const inicio = (paginaParticipantes - 1) * JUGADORES_POR_PAGINA;
    return participantesFiltrados.slice(inicio, inicio + JUGADORES_POR_PAGINA);
  }, [participantesFiltrados, paginaParticipantes]);

  function confirmarEliminarParticipante() {
    if (!jugadorAEliminar) return;
    const nombre = jugadorAEliminar;
    setParticipantes((prev) => prev.filter((p) => p !== nombre));
    // También removemos al jugador de cualquier equipo del torneo
    setEquipos((prev) =>
      prev.map((eq) => ({
        ...eq,
        jugadores: eq.jugadores.filter((j) => j !== nombre),
      }))
    );
    setJugadorAEliminar(null);
    setToastMensaje("Jugador eliminado con éxito");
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

  // Fixture ordenado cronológicamente (Fecha 1 primero, Fecha 2 después, etc.)
  const fixtureOrdenado = useMemo(() => {
    return [...fixture].sort((a, b) => a.numero - b.numero);
  }, [fixture]);

  // Fecha por defecto: la primera con partidos pendientes o la última disponible
  const indiceFechaPorDefecto = useMemo(() => {
    if (fixtureOrdenado.length === 0) return 0;
    const primeraPendiente = fixtureOrdenado.findIndex((f) => f.partidos.some((p) => !p.jugado));
    return primeraPendiente !== -1 ? primeraPendiente : fixtureOrdenado.length - 1;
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
  const [todosSupervisores, setTodosSupervisores] = useState<Supervisor[]>(SUPERVISORES);
  const [modalAsignarSupervisor, setModalAsignarSupervisor] = useState(false);
  const [supervisorSeleccionadoId, setSupervisorSeleccionadoId] = useState("");
  const [supervisorADesasignar, setSupervisorADesasignar] = useState<Supervisor | null>(null);
  const [errorSupervisor, setErrorSupervisor] = useState<string | null>(null);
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

  const supervisoresDisponibles = useMemo(() => {
    return todosSupervisores.filter((s) => !s.torneosIds.includes(torneo?.id ?? ""));
  }, [todosSupervisores, torneo?.id]);

  function abrirAsignarSupervisor() {
    setSupervisorSeleccionadoId(supervisoresDisponibles[0]?.id ?? "");
    setModalAsignarSupervisor(true);
  }

  
  async function handleAsignarSupervisor(e: React.FormEvent) {
    e.preventDefault();
    if (!supervisorSeleccionadoId || !torneo) return;
    setErrorSupervisor(null);

    const esUUID = /^[0-9a-fA-F-]{36}$/.test(torneo.id);
    const usuarioEsUUID = /^[0-9a-fA-F-]{36}$/.test(supervisorSeleccionadoId);

    if (esUUID && usuarioEsUUID) {
      try {
        await apiAsignarSupervisor(torneo.id, { usuarioId: supervisorSeleccionadoId });
      } catch (err: any) {
        setErrorSupervisor(err.message || "Error al asignar supervisor");
        return;
      }
    }

    setTodosSupervisores((prev) =>
      prev.map((s) =>
        s.id === supervisorSeleccionadoId
          ? { ...s, torneosIds: [...s.torneosIds, torneo.id] }
          : s
      )
    );
    setToastMensaje("Supervisor asignado con éxito");
    setModalAsignarSupervisor(false);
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
        alert(err.message || "Error al quitar supervisor");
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
    setToastMensaje(`Se quitó a ${supervisorADesasignar.nombre} del torneo`);
    setSupervisorADesasignar(null);
  }

  // Ranking de predicciones
  const cantidadGanadores: 1 | 2 | 3 = torneo?.cantidadGanadores ?? 3;
  const [rankingPredicciones] = useState<UsuarioPrediccion[]>(PREDICCIONES_MOCK);
  const [perfilUsuarioAbierto, setPerfilUsuarioAbierto] = useState<UsuarioPrediccion | null>(null);
  const [busquedaRanking, setBusquedaRanking] = useState("");
  const [paginaRanking, setPaginaRanking] = useState(1);
  const FILAS_RANKING_POR_PAGINA = 15;

  const rankingFiltrado = useMemo(() => {
    const texto = busquedaRanking.trim().toLowerCase();
    if (!texto) return rankingPredicciones;
    return rankingPredicciones.filter((u) => u.nombre.toLowerCase().includes(texto));
  }, [rankingPredicciones, busquedaRanking]);

  const totalPaginasRanking = Math.ceil(rankingFiltrado.length / FILAS_RANKING_POR_PAGINA) || 1;
  const rankingPaginado = useMemo(() => {
    const inicio = (paginaRanking - 1) * FILAS_RANKING_POR_PAGINA;
    return rankingFiltrado.slice(inicio, inicio + FILAS_RANKING_POR_PAGINA);
  }, [rankingFiltrado, paginaRanking]);

  // Modal de "Nuevo equipo" / "Editar equipo" (comparten el mismo formulario).
  const [modoFormulario, setModoFormulario] = useState<"nuevo" | "editar" | null>(null);
  const [equipoEditandoId, setEquipoEditandoId] = useState<string | null>(null);
  const [equipoAEliminar, setEquipoAEliminar] = useState<Equipo | null>(null);

  const [nombreEquipo, setNombreEquipo] = useState("");
  const [escudoPreview, setEscudoPreview] = useState<string | undefined>(undefined);
  const [busquedaJugador, setBusquedaJugador] = useState("");
  const [seleccionados, setSeleccionados] = useState<Jugador[]>([]);

  const resultadosJugadores = useMemo(() => {
    const seleccionadosIds = new Set(seleccionados.map((j) => j.id));
    return buscarJugadores(busquedaJugador).filter((j) => !seleccionadosIds.has(j.id));
  }, [busquedaJugador, seleccionados]);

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
    // Los jugadores del equipo están guardados como "Nombre Apellido" (string). Acá los
    // volvemos a emparejar con la base de jugadores para poder mostrarlos como chips y
    // dejar que se puedan sacar/agregar igual que en "Nuevo equipo".
    const seleccionadosIniciales: Jugador[] = eq.jugadores.map((nombreCompleto, i) => {
      const encontrado = JUGADORES.find((j) => `${j.nombre} ${j.apellido}` === nombreCompleto);
      return encontrado ?? { id: `libre-${eq.id}-${i}`, nombre: nombreCompleto, apellido: "" };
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

  function confirmarEliminarEquipo() {
    if (!equipoAEliminar) return;
    const tienePartidos = fixture.some((f) =>
      f.partidos.some(
        (p) => p.equipoLocalId === equipoAEliminar.id || p.equipoVisitanteId === equipoAEliminar.id
      )
    );
    if (tienePartidos) {
      alert("No se puede eliminar el equipo porque ya tiene partidos asignados en el fixture.");
      setEquipoAEliminar(null);
      return;
    }

    setEquipos((prev) => prev.filter((eq) => eq.id !== equipoAEliminar.id));
    // TODO: conectar con el backend real cuando esté disponible DELETE /torneos/:id/equipos/:equipoId
    setToastMensaje(`Equipo "${equipoAEliminar.nombre}" eliminado`);
    setEquipoAEliminar(null);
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

  function handleSubmitEquipo(e: React.FormEvent) {
    e.preventDefault();
    if (!nombreEquipo.trim()) return;

    if (modoFormulario === "editar" && equipoEditandoId) {
      setEquipos((prev) =>
        prev.map((eq) =>
          eq.id === equipoEditandoId
            ? {
                ...eq,
                nombre: nombreEquipo.trim(),
                escudo: escudoPreview,
                jugadores: nombresJugadores(seleccionados),
              }
            : eq
        )
      );
      // TODO: conectar con el backend real para actualizar el equipo.
    } else {
      const nuevo: Equipo = {
        id: `equipo-${Date.now()}`,
        nombre: nombreEquipo.trim(),
        puntos: 0,
        jugadores: nombresJugadores(seleccionados),
        escudo: escudoPreview,
      };
      // TODO: conectar con el backend real para crear el equipo.
      setEquipos((prev) => [...prev, nuevo]);
    }
    cerrarFormularioEquipo();
  }

  function equipoPorId(idEquipo: string): Equipo | undefined {
    return equipos.find((e) => e.id === idEquipo);
  }

  // ---------- "Agregar partido" ----------
  const [modalPartidoAbierto, setModalPartidoAbierto] = useState(false);
  const [plLocalId, setPlLocalId] = useState("");
  const [plVisitanteId, setPlVisitanteId] = useState("");
  const [plFechaNum, setPlFechaNum] = useState("nueva");
  const [plDatetime, setPlDatetime] = useState("");
  const [plError, setPlError] = useState<string | null>(null);

  function abrirNuevoPartido() {
    setPlLocalId("");
    setPlVisitanteId("");
    // Por defecto sugerir la última fecha creada (la más alta) o "nueva"
    const ultimaFecha = fixture.length > 0 ? Math.max(...fixture.map((f) => f.numero)) : null;
    setPlFechaNum(ultimaFecha !== null ? String(ultimaFecha) : "nueva");
    setPlDatetime("");
    setPlError(null);
    setModalPartidoAbierto(true);
  }

  function cerrarNuevoPartido() {
    setModalPartidoAbierto(false);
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
    if (!plDatetime) {
      setPlError("Elegí la fecha y hora del partido.");
      return;
    }

    const { fecha, hora, cierre } = formatearFechaHora(plDatetime);
    const nuevoPartido: PartidoFixture = {
      id: `partido-${Date.now()}`,
      equipoLocalId: plLocalId,
      equipoVisitanteId: plVisitanteId,
      fecha,
      hora,
      cierre,
      jugado: false,
    };

    setFixture((prev) => {
      if (plFechaNum === "nueva") {
        const siguienteNumero = prev.length > 0 ? Math.max(...prev.map((f) => f.numero)) + 1 : 1;
        return [...prev, { numero: siguienteNumero, partidos: [nuevoPartido] }];
      }
      const numero = Number(plFechaNum);
      return prev.map((f) => (f.numero === numero ? { ...f, partidos: [...f.partidos, nuevoPartido] } : f));
    });

    cerrarNuevoPartido();
  }

  // ---------- Resultados ----------
  const [borradores, setBorradores] = useState<Record<string, BorradorResultado>>({});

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
    if (!b.mostrandoGoleadores && (nLocal > 0 || nVisitante > 0)) {
      actualizarBorrador(p, { mostrandoGoleadores: true });
    } else {
      if (
        b.golesAsignadosLocal.length !== nLocal ||
        b.golesAsignadosVisitante.length !== nVisitante
      ) {
        return;
      }
      confirmarResultado(p);
    }
  }

  function confirmarResultado(p: PartidoFixture) {
    const b = getBorrador(p);
    const nLocal = Number(b.golesLocal) || 0;
    const nVisitante = Number(b.golesVisitante) || 0;
    const goleadores: Goleador[] = [
      ...b.golesAsignadosLocal.map((jugador) => ({ jugador, equipoId: p.equipoLocalId })),
      ...b.golesAsignadosVisitante.map((jugador) => ({ jugador, equipoId: p.equipoVisitanteId })),
    ];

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
    setToastMensaje("Resultado guardado con éxito");
    // TODO: conectar con el backend real para guardar el resultado.
    setBorradores((prev) => {
      const copia = { ...prev };
      delete copia[p.id];
      return copia;
    });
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
              <button type="button" className="btn btn-dark btn-sm" onClick={abrirNuevoEquipo}>
                + Agregar equipo
              </button>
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
                        <div className="bo-table-action-group">
                          <button
                            type="button"
                            className="btn btn-outline-dark btn-sm"
                            onClick={() => abrirEditarEquipo(eq)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn-dark btn-sm"
                            onClick={() => setEquipoAbierto(eq)}
                          >
                            Ver equipo
                          </button>
                          <button
                            type="button"
                            className="bo-icon-btn bo-icon-btn-danger"
                            aria-label={`Eliminar equipo ${eq.nombre}`}
                            title="Eliminar equipo"
                            onClick={() => setEquipoAEliminar(eq)}
                          >
                            <TrashIcon />
                          </button>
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
              <button type="button" className="btn btn-dark btn-sm" onClick={abrirNuevoPartido}>
                + Agregar partido
              </button>
            </div>

            <div className="fixture-content">
              {fixtureOrdenado.length > 0 && (
                <div className="fixture-jornada-nav">
                  <button
                    type="button"
                    className="fixture-jornada-btn"
                    disabled={indiceFechaFixture <= 0}
                    onClick={() => setIndiceFechaFixture((prev) => prev - 1)}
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
                      onChange={(e) => setIndiceFechaFixture(Number(e.target.value))}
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
                    onClick={() => setIndiceFechaFixture((prev) => prev + 1)}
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
                    onClick={() => setIndiceFechaResultados((prev) => prev - 1)}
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
                      onChange={(e) => setIndiceFechaResultados(Number(e.target.value))}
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
                    onClick={() => setIndiceFechaResultados((prev) => prev + 1)}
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
                      const faltaAsignarGoles =
                        b.mostrandoGoleadores &&
                        (b.golesAsignadosLocal.length !== nLocal ||
                          b.golesAsignadosVisitante.length !== nVisitante);
                      const puedeGuardar =
                        b.golesLocal !== "" &&
                        b.golesVisitante !== "" &&
                        !faltaAsignarGoles;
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
                            {estaEditando ? (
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
                                      <span style={{ color: "#c83b31", marginLeft: ".4rem", fontWeight: 700 }}>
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
                                      <span style={{ color: "#c83b31", marginLeft: ".4rem", fontWeight: 700 }}>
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
          const nombre = `${ins.nombre} ${ins.apellido}`;
          setParticipantes((prev) => (prev.includes(nombre) ? prev : [...prev, nombre]));
          setToastMensaje(`Inscripción de ${nombre} aceptada`);
        }}
      />
    )}

    <section className="bo-card">
      <div className="bo-card-head" style={{ flexWrap: "wrap", gap: ".75rem" }}>
        <h2>Jugadores ({participantes.length})</h2>
        <input
          type="text"
          placeholder="Buscar jugador"
          className="bo-input participantes-search"
          value={busquedaParticipante}
          onChange={(e) => handleCambioBusqueda(e.target.value)}
        />
      </div>
      <div className="bo-table-wrap">
        <table className="bo-table participantes-table">
          <tbody>
            {participantesPaginados.map((nombre) => (
              <tr key={nombre}>
                <td style={{ fontWeight: 600 }}>{nombre}</td>
                <td className="bo-table-action">
                  <button
                    type="button"
                    className="bo-icon-btn bo-icon-btn-danger"
                    aria-label={`Eliminar a ${nombre}`}
                    title="Eliminar"
                    onClick={() => setJugadorAEliminar(nombre)}
                  >
                    <TrashIcon />
                  </button>
                </td>
              </tr>
            ))}
            {participantesFiltrados.length === 0 && (
              <tr>
                <td colSpan={2} className="bo-table-empty">
                  {busquedaParticipante
                    ? "No se encontraron jugadores que coincidan con la búsqueda."
                    : "No hay jugadores inscriptos en este torneo."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Paginacion
        paginaActual={paginaParticipantes}
        totalPaginas={totalPaginasParticipantes}
        totalElementos={participantesFiltrados.length}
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
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={abrirAsignarSupervisor}
              >
                + Asignar supervisor
              </button>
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
                        <button
                          type="button"
                          className="bo-icon-btn bo-icon-btn-danger"
                          aria-label={`Quitar supervisor ${s.nombre}`}
                          title="Eliminar del torneo"
                          onClick={() => desasignarSupervisor(s)}
                        >
                          <TrashIcon />
                        </button>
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
                    <th style={{ width: "50px", textAlign: "center" }}>#</th>
                    <th>Jugador</th>
                    <th style={{ textAlign: "center" }}>PTS</th>
                    <th style={{ textAlign: "center" }}>Premio</th>
                    <th aria-hidden="true" style={{ textAlign: "right" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {rankingPaginado.map((u) => {
                    const puesto = rankingPredicciones.findIndex((x) => x.id === u.id) + 1;
                    const tienePremio = puesto <= cantidadGanadores;
                    const estrellaClase =
                      puesto === 1
                        ? "bo-star-gold"
                        : puesto === 2
                        ? "bo-star-silver"
                        : "bo-star-bronze";

                    return (
                      <tr key={u.id}>
                        <td style={{ textAlign: "center", fontWeight: 700, color: "var(--suave-claro)" }}>
                          {puesto}
                        </td>
                        <td style={{ fontWeight: 600 }}>{u.nombre}</td>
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
                        No se encontraron participantes con esa búsqueda.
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
                  onChange={(e) => setNombreEquipo(e.target.value)}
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
            aria-label="Agregar partido"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="modal-close" aria-label="Cerrar" onClick={cerrarNuevoPartido}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <h3>Agregar partido</h3>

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
                <label htmlFor="pl-datetime">Fecha y hora</label>
                <input
                  id="pl-datetime"
                  className="bo-input"
                  type="datetime-local"
                  value={plDatetime}
                  onChange={(e) => setPlDatetime(e.target.value)}
                  required
                />
              </div>

              {plError && <p className="bo-form-error">{plError}</p>}

              <div className="modal-form-actions">
                <button type="button" className="btn btn-outline-dark" onClick={cerrarNuevoPartido}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-dark">
                  Guardar partido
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
              Seleccioná uno de los supervisores registrados para permitirle gestionar y cargar resultados en este torneo.
            </p>

            {supervisoresDisponibles.length > 0 ? (
              <form onSubmit={handleAsignarSupervisor}>
                <div className="bo-field">
                  <label htmlFor="supervisor-select">Supervisor</label>
                  <select
                    id="supervisor-select"
                    className="bo-input"
                    value={supervisorSeleccionadoId}
                    onChange={(e) => setSupervisorSeleccionadoId(e.target.value)}
                  >
                    {supervisoresDisponibles.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre} ({s.email})
                      </option>
                    ))}
                  </select>
                </div>

                {errorSupervisor && (
                  <p className="bo-field-error" style={{ marginTop: ".5rem" }}>
                    {errorSupervisor}
                  </p>
                )}

                <div className="modal-form-actions" style={{ marginTop: "1.2rem" }}>
                  <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={() => setModalAsignarSupervisor(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-dark">
                    Asignar al torneo
                  </button>
                </div>
              </form>
            ) : (
              <div>
                <p className="bo-empty-note">
                  Todos los supervisores registrados ya están asignados a este torneo o todavía no creaste ningún supervisor.
                </p>
                <div className="modal-form-actions" style={{ marginTop: "1rem" }}>
                  <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={() => setModalAsignarSupervisor(false)}
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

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
                  #{rankingPredicciones.findIndex((x) => x.id === perfilUsuarioAbierto.id) + 1}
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
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: confirmar eliminación de participante */}
      {jugadorAEliminar && (
        <div className="modal-overlay" onClick={() => setJugadorAEliminar(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Eliminar participante"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setJugadorAEliminar(null)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <h3>Eliminar participante</h3>
            <p>
              ¿Estás seguro de que querés eliminar a <strong>{jugadorAEliminar}</strong> de este
              torneo? Esta acción no se puede deshacer.
            </p>
            <div className="modal-form-actions">
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => setJugadorAEliminar(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmarEliminarParticipante}
              >
                Eliminar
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

      {/* Toast de confirmación */}
      {toastMensaje && (
        <div className="bo-toast" role="status" aria-live="polite">
          <span className="bo-toast-icon">✓</span>
          {toastMensaje}
        </div>
      )}
    </>
  );
}