"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import BackofficeHeader from "@/components/BackofficeHeader";
import Paginacion from "@/components/Paginacion";
import { CloseIcon, CopyIcon, EditIcon, TrashIcon } from "@/components/BackofficeIcons";
import {
  calcularPozo,
  obtenerLinkInvitacionTorneo,
  type EstadoTorneo,
  type Torneo,
} from "@/data/torneos";

import { pillVisibilidad } from "@/lib/estado-torneo";

import {
  MAX_LONGITUD_CIUDAD,
  MAX_LONGITUD_DIRECCION,
  MAX_LONGITUD_NOMBRE_TORNEO,
  MAX_LONGITUD_POZO,
  errorAliasTransferencia,
  erroresPorCampo,
  sanitizarTexto,
} from "@/lib/validaciones";
import CamposInscripcion, { type TipoInscripcion } from "@/components/CamposInscripcion";

import {
  apiActualizarTorneo,
  apiGenerarInvitacion,
  apiListarDeportes,
  apiListarPlantillas,
  apiListarTorneos,
} from "@/lib/api";
import type {
  ActualizarTorneoPayload,
  DeporteResponse,
  PlantillaResponse,
  TorneoCardResponse,
} from "@/lib/types/torneos";
import { MensajeError, mensajeDeError, useErrorModal, useToast } from "@/components/feedback/FeedbackProvider";


type Filtro = "Todos" | "Activos" | "Próximos" | "Finalizados";
type Visibilidad = "publico" | "privado";

const filtros: Filtro[] = ["Todos", "Activos", "Próximos", "Finalizados"];

function coincideFiltro(torneo: Torneo, filtro: Filtro) {
  if (filtro === "Todos") return true;
  if (filtro === "Activos") return torneo.estado === "En curso";
  if (filtro === "Próximos") return torneo.estado === "Próximo";
  return torneo.estado === "Finalizado";
}

function pillClase(estado: EstadoTorneo) {
  if (estado === "En curso") return "bo-pill bo-pill-lima";
  if (estado === "Finalizado") return "bo-pill bo-pill-dark";
  return "bo-pill";
}

function TorneosContenido() {
  const router = useRouter();
  const searchParams = useSearchParams();
    const [torneosList, setTorneosList] = useState<Torneo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [catalogoPorTorneo, setCatalogoPorTorneo] = useState<
    Record<string, { deporteId: string; plantillaId: string }>
  >({});
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const toast = useToast();
  const [filtro, setFiltro] = useState<Filtro>("Todos");
  const [busqueda, setBusqueda] = useState("");
  const [paginaActual, setPaginaActual] = useState(1);
  const TORNEOS_POR_PAGINA = 10;
  const [guardando, setGuardando] = useState(false);

  async function cargarTorneos() {
    try {
      setCargando(true);
      setErrorCarga(null);
      const res = await apiListarTorneos({ soloMisTorneos: true, limit: 50 });
      // Adaptamos al tipo Torneo que maneja el formulario de edición y la tabla
      const adaptados: Torneo[] = res.data.map((t) => ({
        id: t.id,
        nombre: t.nombre,
        deporte: t.deporteNombre,
        estado: (t.estado === "finalizado" ? "Finalizado" : "En curso") as EstadoTorneo,
        publico: t.visibilidad === "publico",
        jugadores: t.cantidadParticipantes,
        pozo: t.visibilidad === "privado" ? calcularPozo(t.costoInscripcion, t.cantidadParticipantes) : "$0",
        ciudad: t.ciudad || undefined,
        direccion: t.complejo || undefined,
        // Tarjeta completa (soloMisTorneos): null = gratis. Se conserva ausente ≠ null.
        costoInscripcion: t.costoInscripcion,
        aliasTransferencia: t.aliasTransferencia,
        partidosPendientes: [],
        equipos: [],
      }));
      setTorneosList(adaptados);
      setCatalogoPorTorneo(
        Object.fromEntries(
          res.data.map((t) => [t.id, { deporteId: t.deporteId ?? "", plantillaId: t.plantillaId ?? "" }]),
        ),
      );
    } catch (err: unknown) {
      setErrorCarga(err instanceof Error ? err.message : "Error al cargar los torneos");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarTorneos();
  }, []);

  // Verificar si venimos de crear un torneo (?creado=1)
  useEffect(() => {
    if (searchParams.get("creado") === "1") {
      toast.exito("¡Torneo creado con éxito!");
      // Limpiar el parámetro de la URL
      window.history.replaceState(null, "", "/backoffice/torneos");
    }
  }, [searchParams]);

  // Temporizador para que el toast siempre desaparezca a los 3 segundos

  // Modal para confirmar eliminación
  const [torneoAEliminar, setTorneoAEliminar] = useState<Torneo | null>(null);
  const [errorEliminar, setErrorEliminar] = useErrorModal(torneoAEliminar);

  // Modal para editar datos del torneo (mismo formulario que al crearlo)
  const [torneoEditando, setTorneoEditando] = useState<Torneo | null>(null);
  const [nombre, setNombre] = useState("");
  const [deporte, setDeporte] = useState("");
  // Deportes y plantillas siempre desde el back: los ids cambian por ambiente.
  const [deportes, setDeportes] = useState<DeporteResponse[]>([]);
  const [plantillasEdit, setPlantillasEdit] = useState<PlantillaResponse[]>([]);
  const [deporteIdEdit, setDeporteIdEdit] = useState("");
  const [plantillaIdEdit, setPlantillaIdEdit] = useState("");

  useEffect(() => {
    apiListarDeportes()
      .then(setDeportes)
      .catch(() => setDeportes([]));
  }, []);

  // Plantillas del deporte elegido en el modal de edición.
  useEffect(() => {
    if (!deporteIdEdit) return;
    let cancelado = false;
    apiListarPlantillas(deporteIdEdit)
      .then((lista) => {
        if (cancelado) return;
        setPlantillasEdit(lista);
        // Si la plantilla actual no es del deporte elegido, proponemos la primera del sistema.
        setPlantillaIdEdit((actual) =>
          lista.some((p) => p.id === actual)
            ? actual
            : (lista.find((p) => p.tipo === "sistema") ?? lista[0])?.id ?? "",
        );
      })
      .catch(() => !cancelado && setPlantillasEdit([]));
    return () => {
      cancelado = true;
    };
  }, [deporteIdEdit]);

  const [visibilidad, setVisibilidad] = useState<Visibilidad>("publico");
  const [cierre, setCierre] = useState("30 min antes del arranque");
  const [premios, setPremios] = useState("Solo al primero");
  const [pozo, setPozo] = useState("");
  const [tipoInscripcion, setTipoInscripcion] = useState<TipoInscripcion>("gratis");
  const [montoInscripcion, setMontoInscripcion] = useState("");
  const [aliasTransferencia, setAliasTransferencia] = useState("");
  const [errorMonto, setErrorMonto] = useState("");
  const [errorAlias, setErrorAlias] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [direccion, setDireccion] = useState("");
  const [errorEditar, setErrorEditar] = useErrorModal(torneoEditando);

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return torneosList.filter(
      (t) => coincideFiltro(t, filtro) && (texto === "" || t.nombre.toLowerCase().includes(texto))
    );
  }, [torneosList, filtro, busqueda]);

  const totalPaginas = Math.ceil(visibles.length / TORNEOS_POR_PAGINA) || 1;
  const torneosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * TORNEOS_POR_PAGINA;
    return visibles.slice(inicio, inicio + TORNEOS_POR_PAGINA);
  }, [visibles, paginaActual]);

  async function copiarLink(t: Torneo, e?: React.MouseEvent) {
    if (e) e.stopPropagation();
    try {
      // Si es un UUID real de la base de datos, le pedimos el token al backend
      const esUUID = /^[0-9a-fA-F-]{36}$/.test(t.id);
      let link = "";

      if (esUUID) {
        const invitacion = await apiGenerarInvitacion(t.id);
        link = `${window.location.origin}/invitacion/${invitacion.token}`;
      } else {
        // Fallback para torneos mock
        link = `${window.location.origin}/jugador/torneos/${t.id}`;
      }

      await navigator.clipboard.writeText(link);
      toast.exito(`Link de invitación copiado: ${t.nombre}`);
    } catch (err: unknown) {
      toast.error(mensajeDeError(err, "No se pudo generar el link"));
    }
  }

  function abrirEditar(t: Torneo, e: React.MouseEvent) {
    e.stopPropagation();
    if (t.estado === "Finalizado") {
      toast.error("No se puede editar un torneo finalizado.");
      return;
    }
    setTorneoEditando(t);
    setNombre(t.nombre);
    setDeporte(t.deporte);
    const actual = catalogoPorTorneo[t.id];
    setPlantillasEdit([]);
    setDeporteIdEdit(actual?.deporteId || deportes.find((d) => d.nombre === t.deporte)?.id || "");
    setPlantillaIdEdit(actual?.plantillaId ?? "");
    setVisibilidad(t.publico ?? true ? "publico" : "privado");
    setCierre("30 min antes del arranque");
    setPremios(
      t.cantidadGanadores === 3
        ? "Primero, segundo y tercero"
        : t.cantidadGanadores === 2
        ? "Primero y segundo"
        : "Solo al primero"
    );
    setPozo(t.pozo ?? "");
    // Precarga con los datos reales del back: con costo si costoInscripcion es un número.
    const tieneCosto = typeof t.costoInscripcion === "number";
    setTipoInscripcion(tieneCosto ? "costo" : "gratis");
    setMontoInscripcion(tieneCosto ? String(t.costoInscripcion) : "");
    setAliasTransferencia(t.aliasTransferencia ?? "");
    setErrorMonto("");
    setErrorAlias("");
    setCiudad(t.ciudad ?? "");
    setDireccion(t.direccion ?? "");
    setErrorEditar("");
  }

  function cerrarEditar() {
    setTorneoEditando(null);
    setErrorEditar("");
  }

  async function handleGuardarEdicion(e: React.FormEvent) {
  e.preventDefault();
  if (!torneoEditando) return;
  const nombreLimpio = sanitizarTexto(nombre, MAX_LONGITUD_NOMBRE_TORNEO);
  const ciudadLimpia = sanitizarTexto(ciudad, MAX_LONGITUD_CIUDAD);
  const direccionLimpia = sanitizarTexto(direccion, MAX_LONGITUD_DIRECCION);
  const pozoLimpio = sanitizarTexto(pozo, MAX_LONGITUD_POZO);
  if (!nombreLimpio) {
    setErrorEditar("El nombre del torneo es obligatorio.");
    return;
  }
  // Costo y alias van siempre juntos y solo en torneos privados.
  const conCosto = visibilidad === "privado" && tipoInscripcion === "costo";
  if (conCosto) {
    const errMonto = Number(montoInscripcion) > 0 ? "" : "Ingresá el monto de la inscripción (mayor a 0).";
    const errAlias = errorAliasTransferencia(aliasTransferencia);
    setErrorMonto(errMonto);
    setErrorAlias(errAlias);
    if (errMonto || errAlias) return;
  }
  const costoNumero = conCosto ? Number(montoInscripcion) : null;
  const aliasLimpio = conCosto ? aliasTransferencia.trim() : null;
  let cantidadGanadores: 1 | 2 | 3 = 1;
  if (premios === "Primero y segundo") {
    cantidadGanadores = 2;
  } else if (premios === "Primero, segundo y tercero") {
    cantidadGanadores = 3;
  }
  const esPublico = visibilidad === "publico";
  setErrorEditar("");
  setGuardando(true);
  try {
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(torneoEditando.id);
    // Si es un torneo real de PostgreSQL, le pegamos a la API
    if (esUUID) {
      const original = catalogoPorTorneo[torneoEditando.id];
      const cambios: ActualizarTorneoPayload = {
        nombre: nombreLimpio,
        visibilidad,
        ciudad: ciudadLimpia || null,
        complejo: direccionLimpia || null,
        puestosConPremio: cantidadGanadores,
      };
      // Inscripción: privado con costo → monto + alias; privado gratis → costo null (el back borra el
      // alias); público → no se mandan (el back los vacía al cambiar la visibilidad).
      if (!esPublico) {
        cambios.costoInscripcion = costoNumero;
        if (conCosto) cambios.aliasTransferencia = aliasLimpio;
      }
      // Solo mandamos deporte/plantilla si cambiaron (cambiar la plantilla exige que no haya partidos jugados).
      if (deporteIdEdit && deporteIdEdit !== original?.deporteId) cambios.deporteId = deporteIdEdit;
      if (plantillaIdEdit !== (original?.plantillaId ?? "") || cambios.deporteId) {
        cambios.plantillaId = plantillaIdEdit || null;
      }
      await apiActualizarTorneo(torneoEditando.id, cambios);
      await cargarTorneos();
    } else {
      // Actualizamos el estado de la vista para reflejar los cambios en pantalla (torneos mock)
      const datosActualizados: Partial<Torneo> = {
        nombre: nombreLimpio,
        deporte,
        publico: esPublico,
        costoInscripcion: esPublico ? null : costoNumero,
        aliasTransferencia: esPublico ? null : aliasLimpio,
        ciudad: ciudadLimpia || undefined,
        direccion: direccionLimpia || undefined,
        cantidadGanadores,
        pozo: esPublico
          ? pozoLimpio || "Sin pozo monetario"
          : calcularPozo(costoNumero, torneoEditando.jugadores),
      };
      setTorneosList((prev) =>
        prev.map((t) => (t.id === torneoEditando.id ? { ...t, ...datosActualizados } : t))
      );
    }
    toast.exito("Cambios guardados con éxito");
    cerrarEditar();
  } catch (err) {
    // 400 con errores por campo: el de costo/alias va debajo de su input; el resto arriba.
    const { costoInscripcion: errCosto, aliasTransferencia: errAliasBack, ...otros } = erroresPorCampo(err);
    if (errCosto) setErrorMonto(errCosto);
    if (errAliasBack) setErrorAlias(errAliasBack);
    const restantes = Object.values(otros);
    if (restantes.length > 0) setErrorEditar(restantes.join(", "));
    else if (!errCosto && !errAliasBack) {
      setErrorEditar(mensajeDeError(err, "Error al actualizar el torneo en el servidor."));
    }
  } finally {
    setGuardando(false);
  }
}

  function abrirEliminar(t: Torneo, e: React.MouseEvent) {
    e.stopPropagation();
    setTorneoAEliminar(t);
  }

  function confirmarEliminar() {
    if (!torneoAEliminar) return;
    // El back todavía no expone DELETE /torneos/:id: no se simula un borrado que no ocurre.
    // Nunca se reemplaza la lista por los datos de prueba (src/data): la tabla siempre refleja el back.
    if (/^[0-9a-fA-F-]{36}$/.test(torneoAEliminar.id)) {
      setErrorEliminar("Eliminar torneos todavía no está disponible en el servidor.");
      return;
    }
    const eliminado = torneoAEliminar;
    setTorneosList((prev) => prev.filter((t) => t.id !== eliminado.id));
    toast.exito(`Se eliminó el torneo ${eliminado.nombre}`);
    setTorneoAEliminar(null);
  }

  return (
    <div className="bo-page">
      <BackofficeHeader />

      <main className="bo-content wrap">
        <div className="bo-page-head">
          <h1>Torneos</h1>
          <Link href="/backoffice/torneos/nuevo" className="btn btn-dark">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="bo-plus-ic">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Crear torneo
          </Link>
        </div>

        <div className="bo-filter-row">
          <div className="bo-tabs" role="group" aria-label="Filtrar torneos por estado">
            {filtros.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filtro === f}
                onClick={() => {
                  setFiltro(f);
                  setPaginaActual(1);
                }}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="bo-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setPaginaActual(1);
              }}
              placeholder="Buscar torneo…"
              aria-label="Buscar torneo"
            />
          </div>
        </div>

        <section className="bo-card">
          <div className="bo-table-wrap">
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Deporte</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th>Jugadores</th>
                  <th>Pozo</th>
                  <th className="bo-table-action">Acciones</th>
                </tr>
              </thead>
                <tbody>
                  {cargando ? (
                    <tr>
                      <td colSpan={7} className="bo-table-empty">
                        Cargando torneos...
                      </td>
                    </tr>
                  ) : errorCarga ? (
                    <tr>
                      <td colSpan={7} className="bo-table-empty bo-load-error">
                        <span role="alert">{errorCarga}</span>
                      </td>
                    </tr>
                  ) : (
                    <>
                      {torneosPaginados.map((t) => {
                        const esPrivado = !t.publico;
                        const vis = pillVisibilidad(t.publico);
                        return (
                          <tr
                            key={t.id}
                            className="bo-row-clickable"
                            onClick={() => router.push(`/backoffice/torneos/${t.id}`)}
                          >
                            <td>{t.nombre}</td>
                            <td>{t.deporte}</td>
                            <td>
                              <span className={vis.clase}>{vis.texto}</span>
                            </td>
                            <td>
                              <span className={pillClase(t.estado)}>{t.estado}</span>
                            </td>
                            <td>{t.jugadores}</td>
                            <td>{t.pozo}</td>
                            <td className="bo-table-action">
                              <div className="bo-table-action-group">
                                {esPrivado && (
                                  <button
                                    type="button"
                                    className="bo-icon-btn"
                                    aria-label={`Copiar link de invitación del torneo ${t.nombre}`}
                                    title="Copiar link del torneo"
                                    onClick={(e) => copiarLink(t, e)}
                                  >
                                    <CopyIcon />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="bo-icon-btn"
                                  aria-label={t.estado === "Finalizado" ? `El torneo ${t.nombre} está finalizado y no se puede editar` : `Editar torneo ${t.nombre}`}
                                  title={t.estado === "Finalizado" ? "Torneo finalizado (no editable)" : "Editar torneo"}
                                  disabled={t.estado === "Finalizado"}
                                  onClick={(e) => abrirEditar(t, e)}
                                >
                                  <EditIcon />
                                </button>
                                {/* <button
                                  type="button"
                                  className="bo-icon-btn bo-icon-btn-danger"
                                  aria-label={`Eliminar torneo ${t.nombre}`}
                                  title="Eliminar torneo"
                                  onClick={(e) => abrirEliminar(t, e)}
                                >
                                  <TrashIcon />
                                </button> */}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {visibles.length === 0 && (
                        <tr>
                          <td colSpan={7} className="bo-table-empty">
                            {busqueda.trim() !== "" || filtro !== "Todos"
                              ? "No hay torneos que coincidan con la búsqueda."
                              : "Todavía no creaste torneos. Hacé clic en \"Crear torneo\" para empezar."}
                          </td>
                        </tr>
                      )}
                    </>
                  )}
                </tbody>
            </table>
          </div>

          <Paginacion
            paginaActual={paginaActual}
            totalPaginas={totalPaginas}
            totalElementos={visibles.length}
            porPagina={TORNEOS_POR_PAGINA}
            onCambiarPagina={(pag) => setPaginaActual(pag)}
          />
        </section>
      </main>

      {/* Pop-up de confirmación para eliminar torneo */}
      {torneoAEliminar && (
        <div className="modal-overlay" onClick={() => setTorneoAEliminar(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar eliminación"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 440 }}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setTorneoAEliminar(null)}
            >
              <CloseIcon />
            </button>

            <h3>¿Eliminar torneo?</h3>
            <p style={{ fontSize: ".92rem", color: "var(--suave-claro)", marginBottom: "1.4rem" }}>
              ¿Estás seguro de que querés eliminar el torneo <strong>&ldquo;{torneoAEliminar.nombre}&rdquo;</strong>? Esta acción no se puede deshacer y borrará todos los datos asociados.
            </p>

            <MensajeError mensaje={errorEliminar} />

            <div className="modal-form-actions">
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => setTorneoAEliminar(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmarEliminar}
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pop-up de edición de datos del torneo */}
      {torneoEditando && (
        <div className="modal-overlay" onClick={cerrarEditar}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label="Editar torneo"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 680 }}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={cerrarEditar}
            >
              <CloseIcon />
            </button>

            <h3>Editar torneo</h3>

            <MensajeError mensaje={errorEditar} />

            <form onSubmit={handleGuardarEdicion}>
              <div className="bo-form-grid" style={{ marginBottom: "1.2rem" }}>
                <div className="bo-field">
                  <label htmlFor="edit-t-nombre">Nombre del torneo</label>
                  <input
                    id="edit-t-nombre"
                    className="bo-input"
                    type="text"
                    value={nombre}
                    onChange={(e) => {
                      setNombre(e.target.value.slice(0, MAX_LONGITUD_NOMBRE_TORNEO));
                      if (errorEditar) setErrorEditar("");
                    }}
                    maxLength={MAX_LONGITUD_NOMBRE_TORNEO}
                    placeholder="Ej: Torneo Clausura 2026"
                    required
                  />
                  <p className="bo-field-hint">
                    Máx. {MAX_LONGITUD_NOMBRE_TORNEO} caracteres ({nombre.length}/{MAX_LONGITUD_NOMBRE_TORNEO}).
                  </p>
                </div>

                <div className="bo-field">
                  <label htmlFor="edit-t-deporte">Deporte</label>
                  <select
                    id="edit-t-deporte"
                    className="bo-input"
                    value={deporteIdEdit}
                    onChange={(e) => {
                      setPlantillasEdit([]);
                      setDeporteIdEdit(e.target.value);
                      setDeporte(deportes.find((d) => d.id === e.target.value)?.nombre ?? "");
                    }}
                    disabled={deportes.length === 0}
                  >
                    {deportes.length === 0 && <option value="">No hay deportes disponibles</option>}
                    {deportes.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bo-field">
                  <label htmlFor="edit-t-ciudad">Ciudad</label>
                  <input
                    id="edit-t-ciudad"
                    className="bo-input"
                    type="text"
                    value={ciudad}
                    onChange={(e) => setCiudad(e.target.value.slice(0, MAX_LONGITUD_CIUDAD))}
                    maxLength={MAX_LONGITUD_CIUDAD}
                    placeholder="Ej: Baradero, San Pedro, CABA…"
                  />
                  <p className="bo-field-hint">
                    Ciudad o localidad donde se disputa (máx. {MAX_LONGITUD_CIUDAD}).
                  </p>
                </div>

                <div className="bo-field">
                  <label htmlFor="edit-t-direccion">Complejo / Dirección</label>
                  <input
                    id="edit-t-direccion"
                    className="bo-input"
                    type="text"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value.slice(0, MAX_LONGITUD_DIRECCION))}
                    maxLength={MAX_LONGITUD_DIRECCION}
                    placeholder="Ej: Complejo La Cantera - San Martín 450"
                  />
                  <p className="bo-field-hint">
                    Predio o dirección exacta (máx. {MAX_LONGITUD_DIRECCION}).
                  </p>
                </div>

                <div className="bo-field">
                  <label>Visibilidad</label>
                  <div className="bo-segmented" role="group" aria-label="Visibilidad del torneo">
                    <button
                      type="button"
                      aria-pressed={visibilidad === "publico"}
                      onClick={() => setVisibilidad("publico")}
                    >
                      Público
                    </button>
                    <button
                      type="button"
                      aria-pressed={visibilidad === "privado"}
                      onClick={() => setVisibilidad("privado")}
                    >
                      Privado
                    </button>
                  </div>
                  {(visibilidad === "privado" || typeof torneoEditando.costoInscripcion === "number") && (
                    <p className="bo-field-hint">Al pasar a público se quitan el costo y el alias.</p>
                  )}
                </div>

                <div className="bo-field">
                  <label htmlFor="edit-t-puntuacion">Tipo de puntuación</label>
                  <select
                    id="edit-t-puntuacion"
                    className="bo-input"
                    value={plantillaIdEdit}
                    onChange={(e) => setPlantillaIdEdit(e.target.value)}
                  >
                    <option value="">Sin plantilla</option>
                    {plantillasEdit.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} (exacto {p.reglas.resultadoExacto} / ganador {p.reglas.aciertoGanador})
                        {p.tipo === "personalizada" ? " · mía" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bo-field">
                  <label htmlFor="edit-t-cierre">Cierre de pronósticos</label>
                  <select
                    id="edit-t-cierre"
                    className="bo-input"
                    value={cierre}
                    onChange={(e) => setCierre(e.target.value)}
                  >
                    <option>30 min antes del arranque</option>
                    <option>1 hora antes del arranque</option>
                    <option>Al arrancar el partido</option>
                  </select>
                </div>

                <div className="bo-field">
                  <label htmlFor="edit-t-premios">Premios</label>
                  <select
                    id="edit-t-premios"
                    className="bo-input"
                    value={premios}
                    onChange={(e) => setPremios(e.target.value)}
                  >
                    <option>Solo al primero</option>
                    <option>Primero y segundo</option>
                    <option>Primero, segundo y tercero</option>
                  </select>
                </div>

                {visibilidad === "publico" ? (
                  <div className="bo-field">
                    <label htmlFor="edit-t-pozo">Pozo total asignado</label>
                    <input
                      id="edit-t-pozo"
                      className="bo-input"
                      type="text"
                      value={pozo}
                      onChange={(e) => setPozo(e.target.value.slice(0, MAX_LONGITUD_POZO))}
                      maxLength={MAX_LONGITUD_POZO}
                      placeholder="Ej: $100.000 o Sin pozo monetario"
                    />
                    <p className="bo-field-hint">
                      Monto total de premios asignado por el organizador (máx. {MAX_LONGITUD_POZO}).
                    </p>
                  </div>
                ) : (
                  <CamposInscripcion
                    idPrefix="edit-t"
                    tipo={tipoInscripcion}
                    onTipo={(tipo) => {
                      setTipoInscripcion(tipo);
                      setErrorMonto("");
                      setErrorAlias("");
                    }}
                    monto={montoInscripcion}
                    onMonto={(monto) => {
                      setMontoInscripcion(monto);
                      if (errorMonto) setErrorMonto("");
                    }}
                    alias={aliasTransferencia}
                    onAlias={(alias) => {
                      setAliasTransferencia(alias);
                      if (errorAlias) setErrorAlias("");
                    }}
                    errorMonto={errorMonto}
                    errorAlias={errorAlias}
                  />
                )}
              </div>

              <div className="modal-form-actions">
                <button
                  type="button"
                  className="btn btn-outline-dark"
                  onClick={cerrarEditar}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-dark" disabled={guardando}>
                  {guardando ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Toast de confirmación flotante */}
    </div>
  );
}

export default function TorneosPage() {
  return (
    <Suspense fallback={null}>
      <TorneosContenido />
    </Suspense>
  );
}
