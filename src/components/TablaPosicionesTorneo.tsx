import type { Equipo, Fecha } from "@/data/torneos";
import { calcularTablaPosiciones } from "@/lib/posiciones";
import Escudo from "@/components/Escudo";

export default function TablaPosicionesTorneo({ equipos, fixture }: { equipos: Equipo[]; fixture: Fecha[] }) {
  const tabla = calcularTablaPosiciones(equipos, fixture);

  return (
    <section className="bo-card">
      <div className="bo-card-head">
        <h2>Tabla de Posiciones</h2>
      </div>
      <div className="bo-table-wrap">
        <table className="bo-table bo-table-posiciones">
          <thead>
            <tr>
              <th>Equipo</th>
              <th>PJ</th>
              <th>GF</th>
              <th>GC</th>
              <th>DIF</th>
              <th>PTS</th>
            </tr>
          </thead>
          <tbody>
            {tabla.map((eq, i) => (
              <tr key={eq.id}>
                <td>
                  <div className="bo-team-cell">
                    <span className="bo-pos-rank">{i + 1}</span>
                    <Escudo src={eq.escudo} />
                    <span>{eq.nombre}</span>
                  </div>
                </td>
                <td>{eq.pj}</td>
                <td>{eq.gf}</td>
                <td>{eq.gc}</td>
                <td>{eq.dif > 0 ? `+${eq.dif}` : eq.dif}</td>
                <td className="bo-pos-pts">{eq.puntos}</td>
              </tr>
            ))}
            {tabla.length === 0 && (
              <tr>
                <td colSpan={6} className="bo-table-empty">
                  Todavía no hay equipos cargados en este torneo.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}