"use client";

import { useState } from "react";
import BackofficeHeader from "@/components/BackofficeHeader";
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

  // Modal de "Crear deporte" / "Editar deporte" (comparten el mismo formulario).
  const [modoFormulario, setModoFormulario] = useState<ModoFormulario | null>(null);
  const [deporteEditandoId, setDeporteEditandoId] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [tipoPuntuacion, setTipoPuntuacion] = useState<TipoPuntuacion>("Clásica");
  const [error, setError] = useState("");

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
    } else {
      // TODO: conectar con el backend real para crear el deporte.
      const nuevo: Deporte = {
        id: `deporte-${Date.now()}`,
        nombre: nombreLimpio,
        tipoPuntuacion,
      };
      setDeportes((prev) => [...prev, nuevo]);
    }
    cerrarFormulario();
  }

  function eliminarDeporte(d: Deporte) {
    // No se puede borrar un deporte que usan torneos existentes, para no romperlos.
    const asociados = torneosAsociadosDe(d.nombre);
    if (asociados > 0) {
      window.alert(
        `No se puede eliminar "${d.nombre}": hay ${asociados} torneo(s) que usan este deporte.`
      );
      return;
    }

    const ok = window.confirm(`¿Seguro que querés eliminar el deporte "${d.nombre}"?`);
    if (ok) {
      // TODO: conectar con el backend real para eliminar el deporte.
      setDeportes((prev) => prev.filter((x) => x.id !== d.id));
    }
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
                {deportes.map((d) => (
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
                          onClick={() => eliminarDeporte(d)}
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
    </div>
  );
}