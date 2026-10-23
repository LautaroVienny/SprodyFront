// src/data/jugadores.ts

// Base de datos mock de jugadores registrados en la app, para el buscador
// que usa el admin al armar un equipo dentro de un torneo. El día de mañana
// esto se reemplaza por una consulta real al backend (usuarios con rol
// "jugador"), pero la búsqueda por nombre/apellido funciona igual.

export type Jugador = {
  id: string;
  nombre: string;
  apellido: string;
};

export const JUGADORES: Jugador[] = [
  { id: "j1", nombre: "Tomás", apellido: "Ríos" },
  { id: "j2", nombre: "Nico", apellido: "Paz" },
  { id: "j3", nombre: "Fede", apellido: "Álvarez" },
  { id: "j4", nombre: "Juan Cruz", apellido: "Gómez" },
  { id: "j5", nombre: "Lucas", apellido: "Medina" },
  { id: "j6", nombre: "Ezequiel", apellido: "Soto" },
  { id: "j7", nombre: "Martín", apellido: "Giménez" },
  { id: "j8", nombre: "Agustín", apellido: "Rolón" },
  { id: "j9", nombre: "Franco", apellido: "Díaz" },
  { id: "j10", nombre: "Ian", apellido: "Suárez" },
  { id: "j11", nombre: "Valentín", apellido: "Cruz" },
  { id: "j12", nombre: "Bruno", apellido: "Castro" },
  { id: "j13", nombre: "Thiago", apellido: "Ponce" },
  { id: "j14", nombre: "Ramiro", apellido: "Lima" },
  { id: "j15", nombre: "Santiago", apellido: "Molina" },
  { id: "j16", nombre: "Lautaro", apellido: "Verón" },
  { id: "j17", nombre: "Gastón", apellido: "Herrera" },
  { id: "j18", nombre: "Ulises", apellido: "Peralta" },
  { id: "j19", nombre: "Ian", apellido: "Benítez" },
  { id: "j20", nombre: "Mateo", apellido: "Fernández" },
  { id: "j21", nombre: "Ciro", apellido: "Ledesma" },
  { id: "j22", nombre: "Dylan", apellido: "Acosta" },
];

export function buscarJugadores(texto: string): Jugador[] {
  const q = texto.trim().toLowerCase();
  if (!q) return JUGADORES;
  return JUGADORES.filter((j) => {
    const nombreCompleto = `${j.nombre} ${j.apellido}`.toLowerCase();
    return nombreCompleto.includes(q);
  });
}