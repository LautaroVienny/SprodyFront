"use client";

import { useEffect, useMemo, useState } from "react";
import BackofficeHeader from "@/components/BackofficeHeader";
import Paginacion from "@/components/Paginacion";
import { CloseIcon, EditIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/BackofficeIcons";
import { buscarSupervisores, SUPERVISORES, type Supervisor } from "@/data/supervisores";
import { TORNEOS } from "@/data/torneos";
import { apiAsignarSupervisor, apiQuitarSupervisor } from "@/lib/api";

type ModoFormulario = "nuevo" | "editar";

type ErroresFormulario = {
  email?: string;
  torneoId?: string;
};

// Solo se pueden asignar torneos que no terminaron.
const TORNEOS_ASIGNABLES = TORNEOS.filter((t) => t.estado !== "Finalizado");

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function nombreTorneo(id: string): string {
  return TORNEOS.find((t) => t.id === id)?.nombre ?? id;
}

export default function SupervisoresPage() {
  const [supervisores, setSupervisores] = useState<Supervisor[]>(SUPERVISORES);
  const [busqueda, setBusqueda] = useState("");
  const [toastMensaje, setToastMensaje] = useState("");
  const [supervisorAEliminar, setSupervisorAEliminar] = useState<Supervisor | null>(null);
  const [paginaActual, setPaginaActual] = useState(1);
  const SUPERVISORES_POR_PAGINA = 10;

  // El toast flotante desaparece solo después de 3 segundos
  useEffect(() => {
    if (!toastMensaje) return;
    const timer = setTimeout(() => {
      setToastMensaje("");
    }, 3000);
    return () => clearTimeout(timer);
  }, [toastMensaje]);

  // Modal de "Crear supervisor" / "Editar supervisor" (comparten el mismo formulario).
  const [modoFormulario, setModoFormulario] = useState<ModoFormulario | null>(null);
  const [supervisorEditandoId, setSupervisorEditandoId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [torneoSeleccionadoId, setTorneoSeleccionadoId] = useState("");
  const [busquedaTorneo, setBusquedaTorneo] = useState("");
  const [errores, setErrores] = useState<ErroresFormulario>({});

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

    const entradaLimpia = email.trim();
    const torneoEsUUID = /^[0-9a-fA-F-]{36}$/.test(torneoSeleccionadoId);
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(entradaLimpia);

    // Si es un torneo real y se pasó un UUID de usuario, llamamos al backend
    if (torneoEsUUID && esUUID) {
      try {
        const res = await apiAsignarSupervisor(torneoSeleccionadoId, {
          usuarioId: entradaLimpia,
        });

        const datos = {
          id: res.usuarioId,
          nombre: res.apellido ? `${res.nombre} ${res.apellido}` : res.nombre,
          email: res.email,
          torneosIds: [torneoSeleccionadoId],
        };

        setSupervisores((prev) => [...prev, datos]);
        setToastMensaje("Supervisor asignado exitosamente en el servidor");
        cerrarFormulario();
        return;
      } catch (err: any) {
        setErrores({ email: err.message || "Error al asignar supervisor en el servidor" });
        return;
      }
  }

  // Fallback simulado para torneos mock o pruebas locales
  const parteUsuario = entradaLimpia.split("@")[0];
  const nombreGenerado = parteUsuario.charAt(0).toUpperCase() + parteUsuario.slice(1);
  const datos = {
    id: `supervisor-${Date.now()}`,
    nombre: nombreGenerado,
    email: entradaLimpia,
    torneosIds: torneoSeleccionadoId ? [torneoSeleccionadoId] : [],
  };

  setSupervisores((prev) => [...prev, datos]);
  setToastMensaje("Supervisor asignado con éxito");
  cerrarFormulario();
}

  function abrirEliminar(s: Supervisor) {
    setSupervisorAEliminar(s);
  }

  
  async function confirmarEliminar() {
    if (!supervisorAEliminar) return;

    const usuarioEsUUID = /^[0-9a-fA-F-]{36}$/.test(supervisorAEliminar.id);

    // Si es un supervisor real asignado a torneos con UUID, lo damos de baja en el backend
    if (usuarioEsUUID) {
      for (const tId of supervisorAEliminar.torneosIds) {
        if (/^[0-9a-fA-F-]{36}$/.test(tId)) {
          try {
            await apiQuitarSupervisor(tId, supervisorAEliminar.id);
          } catch (err: any) {
            alert(err.message || "Error al desasignar supervisor en el servidor");
            return;
          }
        }
      }
    }

  setSupervisores((prev) => prev.filter((x) => x.id !== supervisorAEliminar.id));
  setToastMensaje(`Se quitó a ${supervisorAEliminar.nombre}`);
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
                {visibles.length === 0 && (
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
                  autoFocus
                />
                {errores.email && <p className="bo-field-error">{errores.email}</p>}
                <p className="bo-field-hint">
                  Ingresá el correo del usuario registrado al que querés otorgar permisos de supervisor.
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
                  {TORNEOS_ASIGNABLES.filter(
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

                  {TORNEOS_ASIGNABLES.filter(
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
                <button type="submit" className="btn btn-dark btn-block">
                  {modoFormulario === "editar" ? "Guardar cambios" : "Asignar supervisor"}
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
      {toastMensaje && (
        <div className="bo-toast" role="status" aria-live="polite">
          <span className="bo-toast-icon">✓</span>
          <span>{toastMensaje}</span>
        </div>
      )}
    </div>
  );
}