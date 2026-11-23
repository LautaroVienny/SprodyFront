
export type Supervisor = {
  id: string;
  nombre: string;
  email: string;
  torneosIds: string[];
};


export const SUPERVISORES: Supervisor[] = [];

export function buscarSupervisores(lista: Supervisor[], texto: string): Supervisor[] {
  const q = texto.trim().toLowerCase();
  if (!q) return lista;
  return lista.filter(
    (s) => s.nombre.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
  );
}

