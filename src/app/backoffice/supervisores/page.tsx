"use client";

import { useMemo, useState } from "react";
import BackofficeHeader from "@/components/BackofficeHeader";
import { CloseIcon, EditIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/BackofficeIcons";
import { buscarSupervisores, SUPERVISORES, type Supervisor } from "@/data/supervisores";
import { TORNEOS } from "@/data/torneos";

type ModoFormulario = "nuevo" | "editar";

type ErroresFormulario = {
  nombre?: string;
  email?: string;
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
  const [aviso, setAviso] = useState("");

  // Modal de "Crear supervisor" / "Editar supervisor" (comparten el mismo formulario).
  const [modoFormulario, setModoFormulario] = useState<ModoFormulario | null>(null);
  const [supervisorEditandoId, setSupervisorEditandoId] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [torneosIds, setTorneosIds] = useState<string[]>([]);
  const [errores, setErrores] = useState<ErroresFormulario>({});

  const visibles = useMemo(
    () => buscarSupervisores(supervisores, busqueda),
    [supervisores, busqueda]
  );

  function abrirNuevoSupervisor() {
    setNombre("");
    setEmail("");
    setTorneosIds([]);
    setErrores({});
    setSupervisorEditandoId(null);
    setModoFormulario("nuevo");
  }

  function abrirEditarSupervisor(s: Supervisor) {
    setNombre(s.nombre);
    setEmail(s.email);
    setTorneosIds(s.torneosIds);
    setErrores({});
    setSupervisorEditandoId(s.id);
    setModoFormulario("editar");
  }

  function cerrarFormulario() {
    setModoFormulario(null);
    setSupervisorEditandoId(null);
    setErrores({});
  }

  function toggleTorneo(id: string) {
    setTorneosIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function validar(): ErroresFormulario {
    const nuevosErrores: ErroresFormulario = {};
    const emailLimpio = email.trim().toLowerCase();

    if (!nombre.trim()) nuevosErrores.nombre = "El nombre y apellido es obligatorio.";

    if (!emailLimpio) {
      nuevosErrores.email = "El email es obligatorio.";
    } else if (!EMAIL_VALIDO.test(emailLimpio)) {
      nuevosErrores.email = "Formato de email no válido.";
    } else if (
      supervisores.some((s) => s.id !== supervisorEditandoId && s.email.toLowerCase() === emailLimpio)
    ) {
      nuevosErrores.email = "Ese email ya se encuentra en uso.";
    }

    return nuevosErrores;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nuevosErrores = validar();
    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length > 0) return;

    const datos = {
      nombre: nombre.trim(),
      email: email.trim().toLowerCase(),
      torneosIds,
    };

    if (modoFormulario === "editar" && supervisorEditandoId) {
      // TODO: conectar con el backend real para actualizar el supervisor.
      setSupervisores((prev) =>
        prev.map((s) => (s.id === supervisorEditandoId ? { ...s, ...datos } : s))
      );
      setAviso(`Se guardaron los cambios de ${datos.nombre}.`);
    } else {
      // TODO: conectar con el backend real para crear el supervisor y enviarle
      // el link de activación de un solo uso por email (ver HU06 / HU12).
      setSupervisores((prev) => [...prev, { id: `supervisor-${Date.now()}`, ...datos }]);
      setAviso(
        `Supervisor creado. Le enviamos a ${datos.email} un link para que cree su contraseña.`
      );
    }
    cerrarFormulario();
  }

  function eliminarSupervisor(s: Supervisor) {
    const ok = window.confirm(
      `¿Seguro que querés eliminar a ${s.nombre}? Ya no va a poder cargar resultados.`
    );
    if (ok) {
      // TODO: conectar con el backend real para eliminar el supervisor.
      setSupervisores((prev) => prev.filter((x) => x.id !== s.id));
      setAviso(`Se eliminó a ${s.nombre}.`);
    }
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

        {aviso && (
          <div className="bo-success-note" role="status">
            <span>{aviso}</span>
            <button type="button" aria-label="Cerrar aviso" onClick={() => setAviso("")}>
              <CloseIcon />
            </button>
          </div>
        )}

        <div className="bo-filter-row">
          <div className="bo-search">
            <SearchIcon />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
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
                {visibles.map((s) => (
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
                          onClick={() => eliminarSupervisor(s)}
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

            <h3>{modoFormulario === "editar" ? "Editar supervisor" : "Crear supervisor"}</h3>

            <form onSubmit={handleSubmit} noValidate>
              <div className="bo-field">
                <label htmlFor="sup-nombre">Nombre y apellido</label>
                <input
                  id="sup-nombre"
                  className="bo-input"
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej: Matías Alarcón"
                  aria-invalid={Boolean(errores.nombre)}
                  autoFocus
                />
                {errores.nombre && <p className="bo-field-error">{errores.nombre}</p>}
              </div>

              <div className="bo-field" style={{ marginTop: "1.1rem" }}>
                <label htmlFor="sup-email">Email</label>
                <input
                  id="sup-email"
                  className="bo-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ej: malarcon@gmail.com"
                  aria-invalid={Boolean(errores.email)}
                />
                {errores.email && <p className="bo-field-error">{errores.email}</p>}
              </div>

              <fieldset className="bo-field bo-fieldset" style={{ marginTop: "1.1rem" }}>
                <legend>
                  Asignar a torneos <span className="bo-muted">(opcional)</span>
                </legend>
                {TORNEOS_ASIGNABLES.length > 0 ? (
                  <div className="bo-check-list">
                    {TORNEOS_ASIGNABLES.map((t) => (
                      <label key={t.id} className="bo-check-row">
                        <input
                          type="checkbox"
                          checked={torneosIds.includes(t.id)}
                          onChange={() => toggleTorneo(t.id)}
                        />
                        <span>{t.nombre}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="bo-empty-note">No hay torneos activos para asignar.</p>
                )}
              </fieldset>

              {modoFormulario === "nuevo" && (
                <p className="bo-field-hint">
                  Al crearlo, el supervisor recibe por email un link de un solo uso para crear su
                  contraseña.
                </p>
              )}

              <div className="bo-modal-actions">
                <button type="submit" className="btn btn-dark btn-block">
                  {modoFormulario === "editar" ? "Guardar cambios" : "Crear"}
                </button>
                <button type="button" className="btn btn-outline-dark btn-block" onClick={cerrarFormulario}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}