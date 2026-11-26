const DIAS_SEMANA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/**
 * Calcula el texto de cierre de pronósticos ("Cierra sáb 17:30")
 * a partir de la fecha del partido y la configuración del torneo
 * ("Al arrancar el partido", "30 min antes del arranque", "1 hora antes del arranque").
 */
export function calcularCierreTexto(fechaPartidoIsoODate: string | Date, tipoCierre?: string | null): string {
  const d = typeof fechaPartidoIsoODate === "string" ? new Date(fechaPartidoIsoODate) : fechaPartidoIsoODate;
  if (isNaN(d.getTime())) return "A confirmar";

  let minutosRestar = 30; // valor por defecto
  if (tipoCierre === "Al arrancar el partido") {
    minutosRestar = 0;
  } else if (tipoCierre === "1 hora antes del arranque") {
    minutosRestar = 60;
  } else if (tipoCierre === "30 min antes del arranque") {
    minutosRestar = 30;
  }

  const cierreDate = new Date(d.getTime() - minutosRestar * 60000);
  const diaSemana = DIAS_SEMANA[cierreDate.getDay()];
  const horas = String(cierreDate.getHours()).padStart(2, "0");
  const minutos = String(cierreDate.getMinutes()).padStart(2, "0");

  return `Cierra ${diaSemana} ${horas}:${minutos}`;
}
