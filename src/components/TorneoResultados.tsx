"use client";

import { useState } from "react";
import { getTorneo, type Fecha, type Goleador, type PartidoFixture } from "@/data/torneos";
import { useConfirm } from "@/components/feedback/FeedbackProvider";

const MAX_GOLES = 30;

function cantidadGoles(valor: string): number {
  const n = parseInt(valor, 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, MAX_GOLES);
}

export default function TorneoResultados({ id }: { id: string }) {
  const torneo = getTorneo(id);
  const equipos = torneo?.equipos ?? [];

  const [fixture, setFixture] = useState<Fecha[]>(torneo?.fixture ?? []);
  const [partido, setPartido] = useState<PartidoFixture | null>(null);
  const confirmar = useConfirm();
  const [golesLocal, setGolesLocal] = useState("");
  const [golesVisitante, setGolesVisitante] = useState("");
  const [goleadoresLocal, setGoleadoresLocal] = useState<string[]>([]);
  const [goleadoresVisitante, setGoleadoresVisitante] = useState<string[]>([]);

  if (!torneo) return null;

  function equipoPorId(idEquipo: string) {
    return equipos.find((e) => e.id === idEquipo);
  }

  const todos = fixture.flatMap((f) => f.partidos);
  const cargados = todos.filter((p) => p.jugado).length;

  function abrir(p: PartidoFixture) {
    const goles = p.goleadores ?? [];
    setPartido(p);
    setGolesLocal(p.jugado ? String(p.golesLocal ?? 0) : "");
    setGolesVisitante(p.jugado ? String(p.golesVisitante ?? 0) : "");
    setGoleadoresLocal(goles.filter((g) => g.equipoId === p.equipoLocalId).map((g) => g.jugador));
    setGoleadoresVisitante(
      goles.filter((g) => g.equipoId === p.equipoVisitanteId).map((g) => g.jugador)
    );
  }

  function cerrar() {
    setPartido(null);
  }

  function elegirGoleador(lado: "local" | "visitante", indice: number, nombre: string) {
    const setLista = lado === "local" ? setGoleadoresLocal : setGoleadoresVisitante;
    const cantidad = cantidadGoles(lado === "local" ? golesLocal : golesVisitante);
    setLista((prev) => {
      const copia = Array.from({ length: cantidad }, (_, i) => prev[i] ?? "");
      copia[indice] = nombre;
      return copia;
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!partido || golesLocal === "" || golesVisitante === "") return;

    const gl = cantidadGoles(golesLocal);
    const gv = cantidadGoles(golesVisitante);

    const goleadores: Goleador[] = [
      ...goleadoresLocal
        .slice(0, gl)
        .filter(Boolean)
        .map((jugador) => ({ jugador, equipoId: partido.equipoLocalId })),
      ...goleadoresVisitante
        .slice(0, gv)
        .filter(Boolean)
        .map((jugador) => ({ jugador, equipoId: partido.equipoVisitanteId })),
    ];

    setFixture((prev) =>
      prev.map((f) => ({
        ...f,
        partidos: f.partidos.map((p) =>
          p.id === partido.id
            ? { ...p, jugado: true, golesLocal: gl, golesVisitante: gv, goleadores }
            : p
        ),
      }))
    );
    // TODO: conectar con el backend real para guardar el resultado.
    cerrar();
  }

  async function handleAnular() {
    if (!partido) return;
    const ok = await confirmar({
      titulo: "Anular resultado",
      mensaje: "¿Seguro que querés anular este resultado? El partido vuelve a quedar sin resultado cargado.",
      textoConfirmar: "Anular resultado",
      peligroso: true,
    });
    if (!ok) return;
    setFixture((prev) =>
      prev.map((f) => ({
        ...f,
        partidos: f.partidos.map((p) =>
          p.id === partido.id
            ? { ...p, jugado: false, golesLocal: undefined, golesVisitante: undefined, goleadores: undefined }
            : p
        ),
      }))
    );
    // TODO: conectar con el backend real para anular el resultado.
    cerrar();
  }

  const local = partido ? equipoPorId(partido.equipoLocalId) : undefined;
  const visitante = partido ? equipoPorId(partido.equipoVisitanteId) : undefined;
  const nLocal = cantidadGoles(golesLocal);
  const nVisitante = cantidadGoles(golesVisitante);

  return (
    <>
      <section className="bo-card" style={{ paddingBottom: "1.5rem" }}>
        <div className="bo-card-head">
          <h2>Resultados</h2>
          <span className="bo-empty-note">
            {cargados} de {todos.length} partidos con resultado cargado
          </span>
        </div>

        {fixture.length === 0 && (
          <p className="bo-empty-note">
            Todavía no hay partidos en el fixture. Cargalos en la pestaña Fixture para poder
            cargar sus resultados.
          </p>
        )}

        {fixture.map((fecha) => (
          <div key={fecha.numero} className="fixture-fecha">
            <div className="fixture-fecha-head">Fecha {fecha.numero}</div>
            <div className="bo-table-wrap">
              <table className="bo-table">
                <thead>
                  <tr>
                    <th>Partido</th>
                    <th>Resultado</th>
                    <th aria-hidden="true"></th>
                  </tr>
                </thead>
                <tbody>
                  {fecha.partidos.map((p) => (
                    <tr key={p.id}>
                      <td>
                        {equipoPorId(p.equipoLocalId)?.nombre ?? "Equipo"} vs{" "}
                        {equipoPorId(p.equipoVisitanteId)?.nombre ?? "Equipo"}
                        <br />
                        <small>
                          {p.fecha} · {p.hora}
                        </small>
                      </td>
                      <td>
                        {p.jugado ? (
                          <span className="bo-pill bo-pill-dark">
                            {p.golesLocal} - {p.golesVisitante}
                          </span>
                        ) : (
                          <span className="bo-pill">Sin cargar</span>
                        )}
                      </td>
                      <td className="bo-table-action">
                        <button
                          type="button"
                          className={p.jugado ? "btn btn-outline-dark btn-sm" : "btn btn-dark btn-sm"}
                          onClick={() => abrir(p)}
                        >
                          {p.jugado ? "Editar resultado" : "Cargar resultado"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </section>

      {partido && (
        <div className="modal-overlay" onClick={cerrar}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label="Cargar resultado"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="modal-close" aria-label="Cerrar" onClick={cerrar}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <h3>{partido.jugado ? "Editar resultado" : "Cargar resultado"}</h3>
            <p className="bo-empty-note">
              {local?.nombre ?? "Equipo"} vs {visitante?.nombre ?? "Equipo"}
            </p>

            <form onSubmit={handleSubmit}>
              <div className="bo-field">
                <label htmlFor="res-goles-local">Goles de {local?.nombre ?? "local"}</label>
                <input
                  id="res-goles-local"
                  className="bo-input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_GOLES}
                  value={golesLocal}
                  onChange={(e) => setGolesLocal(e.target.value)}
                  required
                />
              </div>

              <div className="bo-field">
                <label htmlFor="res-goles-visitante">
                  Goles de {visitante?.nombre ?? "visitante"}
                </label>
                <input
                  id="res-goles-visitante"
                  className="bo-input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_GOLES}
                  value={golesVisitante}
                  onChange={(e) => setGolesVisitante(e.target.value)}
                  required
                />
              </div>

              {(nLocal > 0 || nVisitante > 0) && (
                <div className="bo-field">
                  <label>Goleadores (opcional)</label>

                  {Array.from({ length: nLocal }, (_, i) => (
                    <select
                      key={`l-${i}`}
                      className="bo-input"
                      aria-label={`Gol ${i + 1} de ${local?.nombre ?? "local"}`}
                      value={goleadoresLocal[i] ?? ""}
                      onChange={(e) => elegirGoleador("local", i, e.target.value)}
                      style={{ marginBottom: ".5rem" }}
                    >
                      <option value="">
                        Gol {i + 1} de {local?.nombre ?? "local"} · sin especificar
                      </option>
                      {(local?.jugadores ?? []).map((j) => (
                        <option key={j} value={j}>
                          {j}
                        </option>
                      ))}
                    </select>
                  ))}

                  {Array.from({ length: nVisitante }, (_, i) => (
                    <select
                      key={`v-${i}`}
                      className="bo-input"
                      aria-label={`Gol ${i + 1} de ${visitante?.nombre ?? "visitante"}`}
                      value={goleadoresVisitante[i] ?? ""}
                      onChange={(e) => elegirGoleador("visitante", i, e.target.value)}
                      style={{ marginBottom: ".5rem" }}
                    >
                      <option value="">
                        Gol {i + 1} de {visitante?.nombre ?? "visitante"} · sin especificar
                      </option>
                      {(visitante?.jugadores ?? []).map((j) => (
                        <option key={j} value={j}>
                          {j}
                        </option>
                      ))}
                    </select>
                  ))}
                </div>
              )}

              <button type="submit" className="btn btn-dark btn-block" style={{ marginTop: ".5rem" }}>
                Guardar resultado
              </button>

              {partido.jugado && (
                <button
                  type="button"
                  className="btn-text-danger"
                  style={{ marginTop: ".75rem" }}
                  onClick={handleAnular}
                >
                  Anular resultado
                </button>
              )}
            </form>
          </div>
        </div>
      )}
    </>
  );
}