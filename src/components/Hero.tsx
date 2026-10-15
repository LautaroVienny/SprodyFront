import Link from "next/link";
import MatchDemo from "./MatchDemo";

export default function Hero() {
  return (
    <section className="hero dark" id="inicio">
      <svg className="speed" viewBox="0 0 700 500" aria-hidden="true" focusable="false">
        <line x1="-40" y1="330" x2="330" y2="-30" />
        <line x1="-40" y1="400" x2="400" y2="-40" />
        <line x1="-40" y1="470" x2="470" y2="-40" />
      </svg>

      <div className="wrap hero-grid">
        <div className="hero-copy">
          <h1>Pronosticá los partidos de tu torneo</h1>
          <p className="lead">
            Sprody convierte los torneos amateurs en un prode con ranking. Elegís el resultado, sumás
            puntos y competís con toda tu comunidad.
          </p>
          <div className="hero-actions">
            <a className="btn btn-lime" href="#como-funciona">
              Ver cómo funciona
            </a>
            <Link className="btn btn-ghost" href="/login">
              Iniciar sesión
            </Link>
          </div>
        </div>

        <MatchDemo />
      </div>
    </section>
  );
}
