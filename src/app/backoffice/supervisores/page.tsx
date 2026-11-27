"use client";

import { useEffect, useMemo, useState } from "react";
import BackofficeHeader from "@/components/BackofficeHeader";
import Paginacion from "@/components/Paginacion";
import { CloseIcon, EditIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/BackofficeIcons";
import { buscarSupervisores, type Supervisor } from "@/data/supervisores";
import {
  apiAsignarSupervisor,
  apiBuscarUsuarioPorEmail,
  apiListarSupervisores,
  apiListarTorneosAsignables,
  apiQuitarSupervisor,
} from "@/lib/api";
import { MensajeError, mensajeDeError, useErrorModal, useToast } from "@/components/feedback/FeedbackProvider";
import { useSesion } from "@/lib/sesion";

type ModoFormulario = "nuevo" | "editar";

type ErroresFormulario = {
  email?: string;
  torneoId?: string;
};

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type TorneoOpcion = { id: string; nombre: string };

export default function SupervisoresPage() {
  // Torneos del organizador y sus supervisores, siempre desde el back.
  const [torneos, setTorneos] = useState<TorneoOpcion[]>([]);
  const [supervisores, setSupervisores] = useState<Supervisor[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const toast = useToast();
  const [supervisorAEliminar, setSupervisorAEliminar] = useState<Supervisor | null>(null);
  const [errorEliminar, setErrorEliminar] = useErrorModal(supervisorAEliminar);
  const [paginaActual, setPaginaActual] = useState(1);
  const SUPERVISORES_POR_PAGINA = 10;


  // Modal de "Crear supervisor" / "Editar supervisor" (comparten el mismo formulario).
  const [modoFormulario, setModoFormulario] = useState<ModoFormulario | null>(null);
  const [supervisorEditandoId, setSupervisorEditandoId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [torneoSeleccionadoId, setTorneoSeleccionadoId] = useState("");
  const [busquedaTorneo, setBusquedaTorneo] = useState("");
  const [errores, setErrores] = useState<ErroresFormulario>({});

  const sesion = useSesion();
  const usuarioId = sesion?.usuarioId ?? sesion?.supervisorId;
  const superadmin = sesion?.superadmin ?? false;

  useEffect(() => {
    if (!sesion) return;
    let cancelado = false;
    (async () => {
      try {
        // Torneos reales actuales (GET /torneos): activos y organizados por el usuario.
        const asignables = await apiListarTorneosAsignables({ usuarioId, superadmin });
        const lista = asignables.map((t) => ({ id: t.id, nombre: t.nombre }));
        // El back lista supervisores por torneo; un usuario supervisa a lo sumo un torneo.
        const porTorneo = await Promise.all(
          lista.map((t) => apiListarSupervisores(t.id).then((sups) => sups.map((sup) => ({ sup, torneoId: t.id }))))
        );
        if (cancelado) return;
        setTorneos(lista);
        setSupervisores(
          porTorneo.flat().map(({ sup, torneoId }) => ({
            id: sup.usuarioId,
            nombre: sup.apellido ? `${sup.nombre} ${sup.apellido}` : sup.nombre,
            email: sup.email,
            torneosIds: [torneoId],
          }))
        );
      } catch (err) {
        if (!cancelado) setErrorCarga(mensajeDeError(err, "No se pudieron cargar los supervisores"));
      } finally {
        if (!cancelado) setCargando(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [sesion, usuarioId, superadmin]);

  function nombreTorneo(id: string): string {
    return torneos.find((t) => t.id === id)?.nombre ?? "Torneo";
  }

  const visibles = useMemo(
    () => buscarSupervisores(supervisores, busqueda),
    [supervisores, busqueda]
  );

  const totalPaginas = Math.ceil(visibles.length / SUPERVISORES_POR_PAGINA) || 1;
  const supervisoresPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * SUPERVISORES_POR_PAGINA;
    return visibles.slice(inicio, inicio + SUPERVISORES_POR_PAGINA);
  }, [visibles, paginaActual]);

  function abrirNuevoSupervisor() {
    setEmail("");
    setTorneoSeleccionadoId("");
    setBusquedaTorneo("");
    setErrores({});
    setSupervisorEditandoId(null);
    setModoFormulario("nuevo");
  }

  function abrirEditarSupervisor(s: Supervisor) {
    setEmail(s.email);
    setTorneoSeleccionadoId(s.torneosIds[0] ?? "");
    setBusquedaTorneo("");
    setErrores({});
    setSupervisorEditandoId(s.id);
    setModoFormulario("editar");
  }

  function cerrarFormulario() {
    setModoFormulario(null);
    setSupervisorEditandoId(null);
    setBusquedaTorneo("");
    setErrores({});
  }

  function validar(): ErroresFormulario {
    const nuevosErrores: ErroresFormulario = {};
    const emailLimpio = email.trim().toLowerCase();

    if (!emailLimpio) {
      nuevosErrores.email = "El email del usuario es obligatorio.";
    } else if (!EMAIL_VALIDO.test(emailLimpio)) {
      nuevosErrores.email = "Formato de email no válido.";
    }

    if (!torneoSeleccionadoId) {
      nuevosErrores.torneoId = "Tenés que seleccionar un torneo para asignar.";
    }

    return nuevosErrores;
  }

  
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nuevosErrores = validar();
    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length > 0) return;

    const emailLimpio = email.trim().toLowerCase();
    const editando = supervisores.find((x) => x.id === supervisorEditandoId);
    setGuardando(true);
    try {
      // El back asigna por id: se resuelve el usuario a partir del email exacto (GET /usuarios).
      const usuario = editando
        ? { id: editando.id }
        : await apiBuscarUsuarioPorEmail(emailLimpio);
      if (!usuario) {
        setErrores({ email: "No hay ningún usuario activo registrado con ese email." });
        return;
      }

      const torneoAnterior = editando?.torneosIds[0];
      if (editando && torneoAnterior === torneoSeleccionadoId) {
        cerrarFormulario();
        return;
      }

      // Un usuario supervisa un solo torneo: para cambiarlo hay que quitarlo del anterior.
      if (editando && torneoAnterior) await apiQuitarSupervisor(torneoAnterior, editando.id);
      let res;
      try {
        res = await apiAsignarSupervisor(torneoSeleccionadoId, { usuarioId: usuario.id });
      } catch (err) {
        // Si no se pudo asignar al nuevo, se intenta devolverlo al torneo anterior.
        if (editando && torneoAnterior) {
          await apiAsignarSupervisor(torneoAnterior, { usuarioId: editando.id }).catch(() => undefined);
        }
        throw err;
      }

      const datos: Supervisor = {
        id: res.usuarioId,
        nombre: res.apellido ? `${res.nombre} ${res.apellido}` : res.nombre,
        email: res.email,
        torneosIds: [torneoSeleccionadoId],
      };
      setSupervisores((prev) => [...prev.filter((x) => x.id !== datos.id), datos]);
      toast.exito(editando ? "Asignación actualizada" : "Supervisor asignado con éxito");
      cerrarFormulario();
    } catch (err) {
      setErrores({ email: mensajeDeError(err, "Error al asignar supervisor") });
    } finally {
      setGuardando(false);
    }
  }

  function abrirEliminar(s: Supervisor) {
    setSupervisorAEliminar(s);
  }

  
  async function confirmarEliminar() {
    if (!supervisorAEliminar) return;
    try {
      for (const tId of supervisorAEliminar.torneosIds) {
        await apiQuitarSupervisor(tId, supervisorAEliminar.id);
      }
    } catch (err) {
      setErrorEliminar(mensajeDeError(err, "Error al desasignar supervisor en el servidor"));
      return;
    }
    setSupervisores((prev) => prev.filter((x) => x.id !== supervisorAEliminar.id));
    toast.exito(`Se quitó a ${supervisorAEliminar.nombre}`);
    setSupervisorAEliminar(null);
  }

  return (
    <div className="bo-page">
      <BackofficeHeader />

      <main className="bo-content wrap">
        <div className="bo-page-head">
          <h1>Supervisores</h1>
          <button type="button" className="btn btn-dark" onClick={abrirNuevoSupervisor}>
            <PlusIcon />
            Nuevo supervisor
          </button>
        </div>

        <div className="bo-filter-row">
          <div className="bo-search">
            <SearchIcon />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setPaginaActual(1);
              }}
              placeholder="Buscar por nombre o email…"
              aria-label="Buscar supervisor por nombre o email"
            />
          </div>
        </div>

        <section className="bo-card">
          <div className="bo-table-wrap">
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Email</th>
                  <th>Torneos asignados</th>
                  <th aria-hidden="true"></th>
                </tr>
              </thead>
              <tbody>
                {cargando && (
                  <tr>
                    <td colSpan={4} className="bo-table-empty">Cargando supervisores...</td>
                  </tr>
                )}
                {errorCarga && (
                  <tr>
                    <td colSpan={4} className="bo-table-empty bo-load-error">
                      <span role="alert">{errorCarga}</span>
                    </td>
                  </tr>
                )}
                {supervisoresPaginados.map((s) => (
                  <tr key={s.id}>
                    <td>{s.nombre}</td>
                    <td>{s.email}</td>
                    <td>
                      {s.torneosIds.length > 0 ? (
                        s.torneosIds.map(nombreTorneo).join(", ")
                      ) : (
                        <span className="bo-muted">Sin torneo asignado</span>
                      )}
                    </td>
                    <td className="bo-table-action">
                      <div className="bo-table-action-group">
                        <button
                          type="button"
                          className="bo-icon-btn"
                          aria-label={`Editar a ${s.nombre}`}
                          title="Editar"
                          onClick={() => abrirEditarSupervisor(s)}
                        >
                          <EditIcon />
                        </button>
                        <button
                          type="button"
                          className="bo-icon-btn bo-icon-btn-danger"
                          aria-label={`Eliminar a ${s.nombre}`}
                          title="Eliminar"
                          onClick={() => abrirEliminar(s)}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!cargando && !errorCarga && visibles.length === 0 && (
                  <tr>
                    <td colSpan={4} className="bo-table-empty">
                      {supervisores.length === 0
                        ? "Todavía no creaste ningún supervisor."
                        : "No hay supervisores que coincidan con la búsqueda."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Paginacion
            paginaActual={paginaActual}
            totalPaginas={totalPaginas}
            totalElementos={visibles.length}
            porPagina={SUPERVISORES_POR_PAGINA}
            onCambiarPagina={(pag) => setPaginaActual(pag)}
          />
        </section>
      </main>

      {modoFormulario && (
        <div className="modal-overlay" onClick={cerrarFormulario}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label={modoFormulario === "editar" ? "Editar supervisor" : "Crear supervisor"}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="modal-close" aria-label="Cerrar" onClick={cerrarFormulario}>
              <CloseIcon />
            </button>

            <h3>{modoFormulario === "editar" ? "Editar asignación de supervisor" : "Asignar nuevo supervisor"}</h3>

            <form onSubmit={handleSubmit} noValidate>
              <div className="bo-field">
                <label htmlFor="sup-email">Email del usuario</label>
                <input
                  id="sup-email"
                  className="bo-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ej: usuario@gmail.com"
                  aria-invalid={Boolean(errores.email)}
                  readOnly={modoFormulario === "editar"}
                  autoFocus
                />
                {errores.email && <p className="bo-field-error">{errores.email}</p>}
                <p className="bo-field-hint">
                  {modoFormulario === "editar"
                    ? "Para cambiar de usuario, quitá esta asignación y creá una nueva."
                    : "Ingresá el email completo de un usuario registrado: se busca tal cual, sin autocompletar."}
                </p>
              </div>

              <div className="bo-field" style={{ marginTop: "1.25rem" }}>
                <label htmlFor="sup-torneo-search">Torneo a supervisar</label>
                <input
                  id="sup-torneo-search"
                  className="bo-input"
                  type="text"
                  placeholder="Escribí para filtrar torneos..."
                  value={busquedaTorneo}
                  onChange={(e) => setBusquedaTorneo(e.target.value)}
                  style={{ marginBottom: ".5rem" }}
                />

                <div
                  style={{
                    maxHeight: "160px",
                    overflowY: "auto",
                    border: "1px solid var(--gris)",
                    borderRadius: "8px",
                    padding: ".4rem",
                    background: "var(--blanco)",
                  }}
                >
                  {torneos.filter(
                    (t) =>
                      !busquedaTorneo.trim() ||
                      t.nombre.toLowerCase().includes(busquedaTorneo.trim().toLowerCase())
                  ).map((t) => (
                    <label
                      key={t.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: ".6rem",
                        padding: ".45rem .6rem",
                        borderRadius: "6px",
                        cursor: "pointer",
                        background:
                          torneoSeleccionadoId === t.id ? "rgba(163, 230, 53, 0.2)" : "transparent",
                        fontWeight: torneoSeleccionadoId === t.id ? 600 : 400,
                      }}
                    >
                      <input
                        type="radio"
                        name="torneo-asignado"
                        checked={torneoSeleccionadoId === t.id}
                        onChange={() => setTorneoSeleccionadoId(t.id)}
                      />
                      <span>{t.nombre}</span>
                    </label>
                  ))}

                  {torneos.filter(
                    (t) =>
                      !busquedaTorneo.trim() ||
                      t.nombre.toLowerCase().includes(busquedaTorneo.trim().toLowerCase())
                  ).length === 0 && (
                    <p className="bo-empty-note" style={{ margin: ".5rem 0" }}>
                      No se encontraron torneos.
                    </p>
                  )}
                </div>
                {errores.torneoId && <p className="bo-field-error">{errores.torneoId}</p>}
                <p className="bo-field-hint">
                  Elegí el torneo que tendrá a cargo para cargar resultados y validar fixtures.
                </p>
              </div>

              <div className="bo-modal-actions" style={{ marginTop: "1.5rem" }}>
                <button type="submit" className="btn btn-dark btn-block" disabled={guardando}>
                  {guardando ? "Guardando..." : modoFormulario === "editar" ? "Guardar cambios" : "Asignar supervisor"}
                </button>
                <button type="button" className="btn btn-outline-dark btn-block" onClick={cerrarFormulario}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Pop-up de confirmación para eliminar supervisor */}
      {supervisorAEliminar && (
        <div className="modal-overlay" onClick={() => setSupervisorAEliminar(null)}>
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
              onClick={() => setSupervisorAEliminar(null)}
            >
              <CloseIcon />
            </button>

            <h3>¿Eliminar supervisor?</h3>
            <p style={{ fontSize: ".92rem", color: "var(--suave-claro)", marginBottom: "1.4rem" }}>
              ¿Estás seguro de que querés eliminar a <strong>{supervisorAEliminar.nombre}</strong>? Ya no podrá acceder al sistema ni cargar resultados de partidos.
            </p>

            <MensajeError mensaje={errorEliminar} />

            <div className="modal-form-actions">
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => setSupervisorAEliminar(null)}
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
      {/* Toast flotante */}
    </div>
  );
}