import type { Equipo, Fecha, Goleador } from "@/data/torneos";
import Escudo from "@/components/Escudo";

function agruparGoleadores(goleadores: Goleador[], equipoId: string): [string, number][] {
  const conteo = new Map<string, number>();
  goleadores
    .filter((g) => g.equipoId === equipoId)
    .forEach((g) => conteo.set(g.jugador, (conteo.get(g.jugador) ?? 0) + 1));
  return Array.from(conteo.entries());
}

// Fixture de solo lectura (fechas, partidos, resultados y goleadores).
export default function FixtureTorneo({ fixture, equipos }: { fixture: Fecha[]; equipos: Equipo[] }) {
  const equipoPorId = (id: string) => equipos.find((e) => e.id === id);
  const fixtureOrdenado = [...fixture].sort((a, b) => b.numero - a.numero);

  return (
    <section className="bo-card fixture-card">
      <div className="bo-card-head">
        <h2>Fixture</h2>
      </div>

      <div className="fixture-content">
        {fixtureOrdenado.map((fecha) => (
          <div key={fecha.numero} className="fixture-fecha">
            <div className="fixture-fecha-head">Fecha {fecha.numero}</div>

            <ul className="fixture-partidos">
              {fecha.partidos.map((p) => {
                const local = equipoPorId(p.equipoLocalId);
                const visitante = equipoPorId(p.equipoVisitanteId);
                const golesLocal = p.goleadores ? agruparGoleadores(p.goleadores, p.equipoLocalId) : [];
                const golesVisitante = p.goleadores ? agruparGoleadores(p.goleadores, p.equipoVisitanteId) : [];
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

                    {p.jugado && (golesLocal.length > 0 || golesVisitante.length > 0) && (
                      <div className="fixture-goleadores">
                        <div className="fixture-goleadores-col fixture-goleadores-local">
                          {golesLocal.map(([nombre, cant]) => (
                            <p key={nombre}>
                              ⚽ {nombre}
                              {cant > 1 ? ` ×${cant}` : ""}
                            </p>
                          ))}
                        </div>
                        <div className="fixture-goleadores-col fixture-goleadores-visitante">
                          {golesVisitante.map(([nombre, cant]) => (
                            <p key={nombre}>
                              {nombre}
                              {cant > 1 ? ` ×${cant}` : ""} ⚽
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
        ))}

        {fixture.length === 0 && <p className="bo-empty-note">Todavía no se cargó el fixture de este torneo.</p>}
      </div>
    </section>
  );
}