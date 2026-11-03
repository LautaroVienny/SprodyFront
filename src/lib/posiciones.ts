import type { Equipo, Fecha } from "@/data/torneos";

export const PUNTOS_POR_VICTORIA = 3;
export const PUNTOS_POR_EMPATE = 1;

export type FilaPosicion = {
  id: string;
  nombre: string;
  escudo?: string;
  pj: number;
  gf: number;
  gc: number;
  dif: number;
  puntos: number;
};

/** Tabla calculada desde los partidos jugados. Desempate: puntos, dif de gol, goles a favor. */
export function calcularTablaPosiciones(equipos: Equipo[], fixture: Fecha[]): FilaPosicion[] {
  return equipos
    .map((eq) => {
      let pj = 0;
      let gf = 0;
      let gc = 0;
      let puntos = 0;

      fixture.forEach((fecha) => {
        fecha.partidos.forEach((p) => {
          if (!p.jugado || p.golesLocal === undefined || p.golesVisitante === undefined) return;

          const esLocal = p.equipoLocalId === eq.id;
          const esVisitante = p.equipoVisitanteId === eq.id;
          if (!esLocal && !esVisitante) return;

          const aFavor = esLocal ? p.golesLocal : p.golesVisitante;
          const enContra = esLocal ? p.golesVisitante : p.golesLocal;

          pj += 1;
          gf += aFavor;
          gc += enContra;
          if (aFavor > enContra) puntos += PUNTOS_POR_VICTORIA;
          else if (aFavor === enContra) puntos += PUNTOS_POR_EMPATE;
        });
      });

      return { id: eq.id, nombre: eq.nombre, escudo: eq.escudo, pj, gf, gc, dif: gf - gc, puntos };
    })
    .sort((a, b) => b.puntos - a.puntos || b.dif - a.dif || b.gf - a.gf);
}