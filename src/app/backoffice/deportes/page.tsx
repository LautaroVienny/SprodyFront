"use client";

import { useEffect, useMemo, useState } from "react";
import BackofficeHeader from "@/components/BackofficeHeader";
import Paginacion from "@/components/Paginacion";
import { CloseIcon, EditIcon, PlusIcon, TrashIcon } from "@/components/BackofficeIcons";
import {
  DEPORTES,
  TIPOS_PUNTUACION,
  torneosActivosDe,
  torneosAsociadosDe,
  type Deporte,
  type TipoPuntuacion,
} from "@/data/deportes";

type ModoFormulario = "nuevo" | "editar";

export default function DeportesPage() {
  const [deportes, setDeportes] = useState<Deporte[]>(DEPORTES);
  const [deporteAEliminar, setDeporteAEliminar] = useState<Deporte | null>(null);
  const [bloqueoEliminarMsg, setBloqueoEliminarMsg] = useState("");
  const [toastMensaje, setToastMensaje] = useState("");
  const [paginaActual, setPaginaActual] = useState(1);
  const DEPORTES_POR_PAGINA = 10;

  // El toast flotante desaparece solo a los 3 segundos
  useEffect(() => {
    if (!toastMensaje) return;
    const timer = setTimeout(() => {
      setToastMensaje("");
    }, 3000);
    return () => clearTimeout(timer);
  }, [toastMensaje]);

  // Modal de "Crear deporte" / "Editar deporte" (comparten el mismo formulario).
  const [modoFormulario, setModoFormulario] = useState<ModoFormulario | null>(null);
  const [deporteEditandoId, setDeporteEditandoId] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [tipoPuntuacion, setTipoPuntuacion] = useState<TipoPuntuacion>("Clásica");
  const [error, setError] = useState("");

  const totalPaginas = Math.ceil(deportes.length / DEPORTES_POR_PAGINA) || 1;
  const deportesPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * DEPORTES_POR_PAGINA;
    return deportes.slice(inicio, inicio + DEPORTES_POR_PAGINA);
  }, [deportes, paginaActual]);

  function abrirNuevoDeporte() {
    setNombre("");
    setTipoPuntuacion("Clásica");
    setError("");
    setDeporteEditandoId(null);
    setModoFormulario("nuevo");
  }

  function abrirEditarDeporte(d: Deporte) {
    setNombre(d.nombre);
    setTipoPuntuacion(d.tipoPuntuacion);
    setError("");
    setDeporteEditandoId(d.id);
    setModoFormulario("editar");
  }

  function cerrarFormulario() {
    setModoFormulario(null);
    setDeporteEditandoId(null);
    setError("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nombreLimpio = nombre.trim();

    if (!nombreLimpio) {
      setError("El nombre es obligatorio.");
      return;
    }

    const repetido = deportes.some(
      (d) => d.id !== deporteEditandoId && d.nombre.toLowerCase() === nombreLimpio.toLowerCase()
    );
    if (repetido) {
      setError("Ya existe un deporte con ese nombre.");
      return;
    }

    if (modoFormulario === "editar" && deporteEditandoId) {
      // TODO: conectar con el backend real para actualizar el deporte.
      setDeportes((prev) =>
        prev.map((d) =>
          d.id === deporteEditandoId ? { ...d, nombre: nombreLimpio, tipoPuntuacion } : d
        )
      );
      setToastMensaje("Cambios guardados con éxito");
    } else {
      // TODO: conectar con el backend real para crear el deporte.
      const nuevo: Deporte = {
        id: `deporte-${Date.now()}`,
        nombre: nombreLimpio,
        tipoPuntuacion,
      };
      setDeportes((prev) => [...prev, nuevo]);
      setToastMensaje("Deporte creado con éxito");
    }
    cerrarFormulario();
  }

  function intentarEliminarDeporte(d: Deporte) {
    const asociados = torneosAsociadosDe(d.nombre);
    if (asociados > 0) {
      setBloqueoEliminarMsg(
        `No se puede eliminar "${d.nombre}": hay ${asociados} torneo(s) que usan este deporte.`
      );
      setDeporteAEliminar(d);
      return;
    }
    setBloqueoEliminarMsg("");
    setDeporteAEliminar(d);
  }

  function confirmarEliminar() {
    if (!deporteAEliminar) return;
    setDeportes((prev) => prev.filter((x) => x.id !== deporteAEliminar.id));
    setToastMensaje(`Se eliminó el deporte ${deporteAEliminar.nombre}`);
    setDeporteAEliminar(null);
  }

  return (
    <div className="bo-page">
      <BackofficeHeader />

      <main className="bo-content wrap">
        <div className="bo-page-head">
          <h1>Deportes</h1>
          <button type="button" className="btn btn-dark" onClick={abrirNuevoDeporte}>
            <PlusIcon />
            Nuevo deporte
          </button>
        </div>

        <section className="bo-card">
          <div className="bo-table-wrap">
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Tipo de puntuación</th>
                  <th>Torneos activos</th>
                  <th aria-hidden="true"></th>
                </tr>
              </thead>
              <tbody>
                {deportesPaginados.map((d) => (
                  <tr key={d.id}>
                    <td>{d.nombre}</td>
                    <td>{d.tipoPuntuacion}</td>
                    <td>{torneosActivosDe(d.nombre)}</td>
                    <td className="bo-table-action">
                      <div className="bo-table-action-group">
                        <button
                          type="button"
                          className="bo-icon-btn"
                          aria-label={`Editar ${d.nombre}`}
                          title="Editar"
                          onClick={() => abrirEditarDeporte(d)}
                        >
                          <EditIcon />
                        </button>
                        <button
                          type="button"
                          className="bo-icon-btn bo-icon-btn-danger"
                          aria-label={`Eliminar ${d.nombre}`}
                          title="Eliminar"
                          onClick={() => intentarEliminarDeporte(d)}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {deportes.length === 0 && (
                  <tr>
                    <td colSpan={4} className="bo-table-empty">
                      Todavía no cargaste ningún deporte.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Paginacion
            paginaActual={paginaActual}
            totalPaginas={totalPaginas}
            totalElementos={deportes.length}
            porPagina={DEPORTES_POR_PAGINA}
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
            aria-label={modoFormulario === "editar" ? "Editar deporte" : "Crear deporte"}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="modal-close" aria-label="Cerrar" onClick={cerrarFormulario}>
              <CloseIcon />
            </button>

            <h3>{modoFormulario === "editar" ? "Editar deporte" : "Crear deporte"}</h3>

            <form onSubmit={handleSubmit} noValidate>
              <div className="bo-field">
                <label htmlFor="dep-nombre">Nombre</label>
                <input
                  id="dep-nombre"
                  className="bo-input"
                  type="text"
                  value={nombre}
                  onChange={(e) => {
                    setNombre(e.target.value);
                    setError("");
                  }}
                  placeholder="Ej: Vóley"
                  aria-invalid={error !== ""}
                  autoFocus
                />
                {error && <p className="bo-field-error">{error}</p>}
              </div>

              <div className="bo-field" style={{ marginTop: "1.1rem" }}>
                <label htmlFor="dep-puntuacion">Tipo de puntuación</label>
                <select
                  id="dep-puntuacion"
                  className="bo-input"
                  value={tipoPuntuacion}
                  onChange={(e) => setTipoPuntuacion(e.target.value as TipoPuntuacion)}
                >
                  {TIPOS_PUNTUACION.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <p className="bo-field-hint">
                  Clásica: por goles o puntos (fútbol, básquet). Por sets: tenis, pádel, vóley.
                </p>
              </div>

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
      {/* Pop-up modal de confirmación para eliminar deporte */}
      {deporteAEliminar && (
        <div className="modal-overlay" onClick={() => setDeporteAEliminar(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Eliminar deporte"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 440 }}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setDeporteAEliminar(null)}
            >
              <CloseIcon />
            </button>

            <h3>{bloqueoEliminarMsg ? "No se puede eliminar" : "¿Eliminar deporte?"}</h3>
            
            {bloqueoEliminarMsg ? (
              <>
                <p style={{ fontSize: ".92rem", color: "var(--suave-claro)", marginBottom: "1.4rem" }}>
                  {bloqueoEliminarMsg}
                </p>
                <div className="modal-form-actions">
                  <button
                    type="button"
                    className="btn btn-dark"
                    onClick={() => setDeporteAEliminar(null)}
                  >
                    Entendido
                  </button>
                </div>
              </>
            ) : (
              <>
                <p style={{ fontSize: ".92rem", color: "var(--suave-claro)", marginBottom: "1.4rem" }}>
                  ¿Estás seguro de que querés eliminar el deporte <strong>{deporteAEliminar.nombre}</strong>? Esta acción no se puede deshacer.
                </p>
                <div className="modal-form-actions">
                  <button
                    type="button"
                    className="btn btn-outline-dark"
                    onClick={() => setDeporteAEliminar(null)}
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
              </>
            )}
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