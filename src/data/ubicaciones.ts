// Datos de país → provincia → ciudad para el formulario de registro.
// Argentina viene completa (24 provincias); el resto de los países
// tiene una muestra chica de provincias/ciudades a modo de ejemplo,
// para que la cascada funcione. Se puede completar con más datos
// el día de mañana sin tocar ningún componente.

export type Ubicaciones = Record<string, Record<string, string[]>>;

export const UBICACIONES: Ubicaciones = {
  Argentina: {
    "Buenos Aires": ["La Plata", "Mar del Plata", "Bahía Blanca"],
    "Ciudad Autónoma de Buenos Aires": ["Ciudad Autónoma de Buenos Aires"],
    Catamarca: ["San Fernando del Valle de Catamarca", "Belén"],
    Chaco: ["Resistencia", "Presidencia Roque Sáenz Peña"],
    Chubut: ["Rawson", "Comodoro Rivadavia", "Trelew"],
    Córdoba: ["Córdoba", "Villa Carlos Paz", "Río Cuarto"],
    Corrientes: ["Corrientes", "Goya"],
    "Entre Ríos": ["Paraná", "Concordia", "Gualeguaychú"],
    Formosa: ["Formosa", "Clorinda"],
    Jujuy: ["San Salvador de Jujuy", "Palpalá"],
    "La Pampa": ["Santa Rosa", "General Pico"],
    "La Rioja": ["La Rioja", "Chilecito"],
    Mendoza: ["Mendoza", "San Rafael", "Godoy Cruz"],
    Misiones: ["Posadas", "Puerto Iguazú"],
    Neuquén: ["Neuquén", "San Martín de los Andes"],
    "Río Negro": ["Viedma", "San Carlos de Bariloche"],
    Salta: ["Salta", "Orán"],
    "San Juan": ["San Juan", "Rawson (SJ)"],
    "San Luis": ["San Luis", "Villa Mercedes"],
    "Santa Cruz": ["Río Gallegos", "El Calafate"],
    "Santa Fe": ["Santa Fe", "Rosario", "Rafaela"],
    "Santiago del Estero": ["Santiago del Estero", "Termas de Río Hondo"],
    "Tierra del Fuego": ["Ushuaia", "Río Grande"],
    Tucumán: ["San Miguel de Tucumán", "Tafí Viejo"],
  },
  Uruguay: {
    Montevideo: ["Montevideo"],
    Canelones: ["Canelones", "Las Piedras"],
    Maldonado: ["Maldonado", "Punta del Este"],
  },
  Chile: {
    "Región Metropolitana": ["Santiago"],
    Valparaíso: ["Valparaíso", "Viña del Mar"],
    Biobío: ["Concepción"],
  },
  Paraguay: {
    Central: ["Asunción", "Luque"],
    "Alto Paraná": ["Ciudad del Este"],
  },
  Brasil: {
    "São Paulo": ["São Paulo", "Campinas"],
    "Rio de Janeiro": ["Rio de Janeiro", "Niterói"],
  },
  España: {
    Madrid: ["Madrid"],
    Cataluña: ["Barcelona"],
    Andalucía: ["Sevilla", "Málaga"],
  },
};

export const PAISES = Object.keys(UBICACIONES);

export function provinciasDe(pais: string): string[] {
  return pais ? Object.keys(UBICACIONES[pais] ?? {}) : [];
}

export function ciudadesDe(pais: string, provincia: string): string[] {
  return pais && provincia ? UBICACIONES[pais]?.[provincia] ?? [] : [];
}