import Link from "next/link";

export default function CTASection() {
  return (
    <section className="cta">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="cta-s" src="/img/s-marca.svg" alt="" aria-hidden="true" />
      <div className="wrap cta-inner">
        <div>
          <h2>¿Organizás un torneo?</h2>
          <p>Ingresá al panel para crear torneos, cargar resultados y compartir el link de invitación.</p>
        </div>
        <Link className="btn btn-dark" href="/login">
          Iniciar sesión
        </Link>
      </div>
    </section>
  );
}
