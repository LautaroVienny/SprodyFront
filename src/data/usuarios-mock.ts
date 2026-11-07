import type { RolSesion } from "@/lib/sesion";

export type CuentaMock = {
  usuario: string;
  password: string;
  rol: RolSesion;
  /** Solo supervisores: id que exista en data/supervisores.ts. */
  supervisorId?: string;
};

export const CUENTAS_MOCK: CuentaMock[] = [
  { usuario: "admin", password: "123", rol: "admin" },
  { usuario: "super", password: "123", rol: "supervisor", supervisorId: "s1" },
  { usuario: "jugador", password: "123", rol: "jugador" },
];

export function autenticarMock(usuario: string, password: string): CuentaMock | null {
  const buscado = usuario.trim().toLowerCase();
  return CUENTAS_MOCK.find((c) => c.usuario === buscado && c.password === password) ?? null;
}