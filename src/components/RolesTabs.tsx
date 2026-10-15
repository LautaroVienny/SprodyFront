"use client";

import { useRef, useState } from "react";

const roles = [
  {
    id: "jugador",
    nombre: "Jugador",
    intro: "Se registra y compite en los torneos que elige.",
    items: [
      "Se une a torneos públicos, o a privados con el link de invitación.",
      "Carga, edita o elimina sus pronósticos hasta el cierre.",
      "Sigue las posiciones y el ranking de cada torneo.",
      "Tiene su perfil con aciertos, efectividad, torneos ganados y premios.",
      "Marca sus torneos favoritos para verlos primero.",
    ],
  },
  {
    id: "organizador",
    nombre: "Organizador",
    intro: "Arma y administra los torneos desde el panel de administración.",
    items: [
      "Crea torneos: deporte, formato y si son públicos o privados.",
      "Da de alta equipos y arma el fixture.",
      "Define la fecha límite de pronósticos y la plantilla de puntuación.",
      "Genera el link de invitación para torneos privados.",
      "Crea supervisores y los asigna a un torneo, o carga los resultados él mismo.",
    ],
  },
  {
    id: "supervisor",
    nombre: "Supervisor",
    intro: "Colabora con el organizador en un torneo puntual.",
    items: [
      "Carga los resultados de los partidos del torneo que tiene asignado.",
      "Consulta las posiciones y el avance del torneo.",
      "No puede crear ni editar torneos, equipos o deportes.",
      "Cada resultado queda registrado con quién lo cargó.",
    ],
  },
  {
    id: "invitado",
    nombre: "Invitado",
    intro: "Mira sin registrarse. Ideal para hinchas y curiosos.",
    items: [
      "Busca torneos públicos por deporte, ciudad o nombre.",
      "Ve fixture, resultados y tablas de posiciones.",
      "Consulta el ranking de cada torneo.",
      "Los torneos privados no le aparecen.",
    ],
  },
];

export default function RolesTabs() {
  const [activo, setActivo] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, i: number) {
    const mapa: Record<string, number> = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    };
    const siguiente = mapa[e.key];
    if (siguiente) {
      e.preventDefault();
      const nuevo = (i + siguiente + roles.length) % roles.length;
      setActivo(nuevo);
      tabRefs.current[nuevo]?.focus();
    }
  }

  return (
    <section className="section section-dark dark" id="roles">
      <div className="wrap">
        <div className="section-head">
          <div>
            <h2 className="section-title">Quién hace qué en Sprody</h2>
            <svg className="swoosh" viewBox="0 0 300 14" aria-hidden="true" focusable="false">
              <path d="M4 10C80 5 200 3 296 6" />
            </svg>
          </div>
          <p className="section-intro">
            Cada persona ve solo lo que necesita. Elegí un rol para ver qué puede hacer.
          </p>
        </div>

        <div className="roles">
          <div className="tablist" role="tablist" aria-label="Roles de la plataforma">
            {roles.map((r, i) => (
              <button
                key={r.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                role="tab"
                id={`tab-${r.id}`}
                aria-controls={`panel-${r.id}`}
                aria-selected={activo === i}
                tabIndex={activo === i ? 0 : -1}
                onClick={() => setActivo(i)}
                onKeyDown={(e) => onKeyDown(e, i)}
              >
                {r.nombre}
              </button>
            ))}
          </div>

          <div className="panels">
            {roles.map((r, i) => (
              <div
                key={r.id}
                role="tabpanel"
                id={`panel-${r.id}`}
                aria-labelledby={`tab-${r.id}`}
                hidden={activo !== i}
              >
                <h3>{r.nombre}</h3>
                <p>{r.intro}</p>
                <ul className="ticks">
                  {r.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
