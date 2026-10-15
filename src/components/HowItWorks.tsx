const pasos = [
  {
    titulo: "Analizá",
    texto:
      "Sumate a un torneo público con un toque, o con el link de invitación si es privado. Mirá el fixture y las posiciones.",
  },
  {
    titulo: "Elegí",
    texto: "Cargá el resultado que esperás de cada partido antes del cierre. Podés editarlo o borrarlo mientras haya tiempo.",
  },
  {
    titulo: "Ganá",
    texto: "Cuando el organizador carga el resultado, Sprody calcula los puntos y actualiza la tabla de posiciones solo.",
  },
];

const ventajas = [
  {
    titulo: "Funciona en el celular",
    texto: "Se adapta a cualquier pantalla, sin instalar nada.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
        <path d="M11 18.5h2" />
      </svg>
    ),
  },
  {
    titulo: "Reglas a la vista",
    texto: "El sistema de puntuación de cada torneo se ve siempre.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 3h8l4 4v14H6z" />
        <path d="M9 12h6M9 16h6" />
      </svg>
    ),
  },
  {
    titulo: "Varios deportes",
    texto: "Fútbol, básquet, tenis, pádel y los que sume cada organizador.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M5 6c4 3 4 9 0 12M19 6c-4 3-4 9 0 12" />
      </svg>
    ),
  },
  {
    titulo: "Ranking claro",
    texto: "Posiciones, desempates y premios, todo en una sola tabla.",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 20V13M12 20V5M19 20V9" />
      </svg>
    ),
  },
];

export default function HowItWorks() {
  return (
    <section className="section" id="como-funciona">
      <div className="wrap">
        <div className="section-head">
          <div>
            <h2 className="section-title">Analizá. Elegí. Ganá.</h2>
            <svg className="swoosh" viewBox="0 0 300 14" aria-hidden="true" focusable="false">
              <path d="M4 10C80 5 200 3 296 6" />
            </svg>
          </div>
          <p className="section-intro">
            Pensamos Sprody para que cargar un pronóstico lleve pocos toques, desde el celular y sin
            vueltas.
          </p>
        </div>

        <ol className="steps">
          {pasos.map((p) => (
            <li key={p.titulo}>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </li>
          ))}
        </ol>

        <ul className="perks">
          {ventajas.map((v) => (
            <li key={v.titulo}>
              <span className="perk-icon">{v.icon}</span>
              <div>
                <strong>{v.titulo}</strong>
                <p>{v.texto}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
