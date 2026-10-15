const equipo = [
  { iniciales: "LV", nombre: "Lautaro Vienny" },
  { iniciales: "GC", nombre: "German Campodonico" },
  { iniciales: "CP", nombre: "Catalina Palpebra" },
  { iniciales: "MC", nombre: "Morena Calderón" },
];

export default function ProjectSection() {
  return (
    <section className="section" id="proyecto">
      <div className="wrap project-grid">
        <div className="project-copy">
          <h2 className="section-title">Un proyecto hecho por estudiantes</h2>
          <svg className="swoosh" viewBox="0 0 300 14" aria-hidden="true" focusable="false">
            <path d="M4 10C80 5 200 3 296 6" />
          </svg>
          <p>
            Sprody es el trabajo final de <strong>Proyectos de desarrollo 2026</strong> (UNSAdA). Nació
            de una idea simple: las ligas y torneos amateurs casi no tienen herramientas digitales para
            que su comunidad participe más allá de la cancha.
          </p>
          <p>
            Trabajamos con metodología ágil (Scrum), en iteraciones cortas, y validamos cada avance con
            organizadores y jugadores reales de torneos amateurs.
          </p>
        </div>

        <aside className="team-card dark" aria-labelledby="team-title">
          <h3 id="team-title">Equipo · Grupo 2</h3>
          <ul className="team">
            {equipo.map((p) => (
              <li key={p.nombre}>
                <span className="avatar" aria-hidden="true">
                  {p.iniciales}
                </span>
                {p.nombre}
              </li>
            ))}
          </ul>
          <p className="team-meta">Proyectos de desarrollo 2026 · UNSAdA</p>
        </aside>
      </div>
    </section>
  );
}
