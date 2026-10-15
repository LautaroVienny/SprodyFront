"use client";

import { useState } from "react";

const MAX_GOLES = 20;

function limpiar(valor: string): string {
  const soloNumeros = valor.replace(/[^0-9]/g, "").slice(0, 2);
  if (soloNumeros === "") return "";
  const num = Math.min(MAX_GOLES, parseInt(soloNumeros, 10));
  return String(num);
}

export default function MatchDemo() {
  const [local, setLocal] = useState("");
  const [visita, setVisita] = useState("");
  const [guardado, setGuardado] = useState(false);
  const [status, setStatus] = useState("");

  const completo = local !== "" && visita !== "";

  function handleGuardar() {
    if (guardado) {
      // Volver a editar
      setGuardado(false);
      setStatus("");
      return;
    }
    if (!completo) return;
    setGuardado(true);
    setStatus(
      `✓ Pronóstico guardado: Los Halcones ${local} – ${visita} Deportivo Sur. Podés editarlo hasta el cierre.`
    );
  }

  return (
    <div className="demo">
      <article className={`match${guardado ? " saved" : ""}`} aria-labelledby="match-title">
        <header className="match-head">
          <h2 id="match-title">Torneo Apertura · Fecha 5</h2>
          <span className="chip">Cierra sáb 18:00</span>
        </header>

        <div className="match-body">
          <div className="side">
            <span className="team">Los Halcones</span>
            <label className="score-box" htmlFor="score-local">
              <input
                id="score-local"
                className="score-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={2}
                placeholder="–"
                aria-label="Goles de Los Halcones"
                value={local}
                disabled={guardado}
                onChange={(e) => setLocal(limpiar(e.target.value))}
              />
            </label>
            <span className="score-hint">Tu pronóstico</span>
          </div>
          <span className="vs" aria-hidden="true">
            vs
          </span>
          <div className="side">
            <span className="team">Deportivo Sur</span>
            <label className="score-box" htmlFor="score-visita">
              <input
                id="score-visita"
                className="score-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={2}
                placeholder="–"
                aria-label="Goles de Deportivo Sur"
                value={visita}
                disabled={guardado}
                onChange={(e) => setVisita(limpiar(e.target.value))}
              />
            </label>
            <span className="score-hint">Tu pronóstico</span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-lime btn-block"
          disabled={!guardado && !completo}
          onClick={handleGuardar}
        >
          {guardado ? "Editar pronóstico" : "Guardar pronóstico"}
        </button>
        <p className="match-status" role="status">
          {status}
        </p>
      </article>
      <p className="demo-note">
        Ejemplo ilustrativo de la pantalla de pronósticos. Probalo: escribí el marcador y guardá.
      </p>
    </div>
  );
}
