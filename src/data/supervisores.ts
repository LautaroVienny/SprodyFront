

export type Supervisor = {
  id: string;
  nombre: string;
  email: string;
  /** Ids de los torneos asignados (ver src/data/torneos.ts). Puede estar vacío. */
  torneosIds: string[];
};

export const SUPERVISORES: Supervisor[] = [
  {
    id: "s1",
    nombre: "Juan Pérez",
    email: "juanperez@gmail.com",
    torneosIds: ["torneo-inicial-baradero-2026", "champions-league"],
  },
  {
    id: "s2",
    nombre: "Lautaro Vienny",
    email: "lautarovienny@gmail.com",
    torneosIds: ["copa-padel"],
  },
  {
    id: "s3",
    nombre: "Matías Alarcón",
    email: "malarcon@gmail.com",
    torneosIds: [],
  },
];

export function buscarSupervisores(lista: Supervisor[], texto: string): Supervisor[] {
  const q = texto.trim().toLowerCase();
  if (!q) return lista;
  return lista.filter(
    (s) => s.nombre.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
  );
}