"use client";

import JugadorHeader from "@/components/JugadorHeader";
import TorneoCard from "@/components/TorneoCard";
import { useAccesoJugador } from "@/lib/jugador-auth";
import {
  evaluarPronostico,
  getPronosticos,
  JUGADOR_ACTUAL,
  nombreEquipo,
  partidosDe,
  puntosDe,
  torneosInscriptos,
} from "@/data/jugador";

export default function MiPerfilPage() {
  const acceso = useAccesoJugador();
  const torneos = torneosInscriptos();
  const pronosticos = getPronosticos();

  // Recorremos todos los partidos jugados que el jugador pronosticó para armar
  // sus estadísticas (aciertos, efectividad, puntos) y la lista de aciertos.
  const evaluados = torneos.flatMap((t) =>
    partidosDe(t)
      .filter((p) => p.jugado && pronosticos[p.id])
      .map((p) => {
        const pron = pronosticos[p.id];
        const resultado = evaluarPronostico(pron, p);
        return { torneo: t, partido: p, pronostico: pron, resultado, puntos: puntosDe(resultado) };
      })
  );

  const aciertos = evaluados.filter((e) => e.puntos > 0);
  const puntosTotales = evaluados.reduce((total, e) => total + e.puntos, 0);
  const efectividad =
    evaluados.length > 0 ? Math.round((aciertos.length / evaluados.length) * 100) : 0;

  if (acceso.estado !== "ok") return null;

  return (
    <div className="bo-page">
      <JugadorHeader />

      <main className="bo-content wrap">
        <div className="jg-perfil-head">
          <span className="jg-avatar" aria-hidden="true">
            {JUGADOR_ACTUAL.nombre[0]}
            {JUGADOR_ACTUAL.apellido[0]}
          </span>
          <div>
            <h1>¡Hola, {JUGADOR_ACTUAL.nombre}!</h1>
            <p className="bo-muted" style={{ margin: 0 }}>
              {JUGADOR_ACTUAL.nombre} {JUGADOR_ACTUAL.apellido} · {JUGADOR_ACTUAL.email} ·{" "}
              {JUGADOR_ACTUAL.ciudad}
            </p>
          </div>
        </div>

        <div className="bo-kpi-row">
          <div className="bo-kpi">
            <span className="bo-kpi-number">{torneos.length}</span>
            <span className="bo-kpi-label">Torneos inscriptos</span>
          </div>
          <div className="bo-kpi">
            <span className="bo-kpi-number">{puntosTotales}</span>
            <span className="bo-kpi-label">Puntos totales</span>
          </div>
          <div className="bo-kpi">
            <span className="bo-kpi-number">{aciertos.length}</span>
            <span className="bo-kpi-label">Aciertos</span>
          </div>
          <div className="bo-kpi">
            <span className="bo-kpi-number">{efectividad}%</span>
            <span className="bo-kpi-label">Efectividad</span>
          </div>
        </div>

        <section>
          <h2 className="jg-section-title">Torneos inscriptos</h2>
          {torneos.length > 0 ? (
            <div className="jg-card-grid">
              {torneos.map((t) => (
                <TorneoCard key={t.id} torneo={t} href={`/jugador/torneos/${t.id}`} />
              ))}
            </div>
          ) : (
            <p className="bo-empty-note">Todavía no te inscribiste a ningún torneo.</p>
          )}
        </section>

        <section className="bo-card">
          <h2>Apuestas ganadas</h2>
          <div className="bo-table-wrap">
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Torneo</th>
                  <th>Partido</th>
                  <th>Resultado</th>
                  <th>Tu pronóstico</th>
                  <th>Puntos</th>
                </tr>
              </thead>
              <tbody>
                {aciertos.map((e) => (
                  <tr key={e.partido.id}>
                    <td>{e.torneo.nombre}</td>
                    <td>
                      {nombreEquipo(e.torneo, e.partido.equipoLocalId)} vs{" "}
                      {nombreEquipo(e.torneo, e.partido.equipoVisitanteId)}
                    </td>
                    <td>
                      {e.partido.golesLocal} - {e.partido.golesVisitante}
                    </td>
                    <td>
                      {e.pronostico.golesLocal} - {e.pronostico.golesVisitante}
                    </td>
                    <td>
                      <span className="bo-pill bo-pill-lima">+{e.puntos}</span>
                    </td>
                  </tr>
                ))}
                {aciertos.length === 0 && (
                  <tr>
                    <td colSpan={5} className="bo-table-empty">
                      Todavía no acertaste ningún pronóstico. ¡Ya va a llegar!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}