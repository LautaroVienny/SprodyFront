"use client";

import Link from "next/link";
import JugadorHeader from "@/components/JugadorHeader";
import TorneoCard from "@/components/TorneoCard";
import { getPronosticos, puntosDelJugadorEn, torneosInscriptos } from "@/data/jugador";

export default function MisTorneosPage() {
  const torneos = torneosInscriptos();
  const pronosticos = getPronosticos();

  return (
    <div className="bo-page">
      <JugadorHeader />

      <main className="bo-content wrap">
        <div className="bo-page-head">
          <h1>Mis torneos inscriptos</h1>
          <Link href="/jugador/explorar" className="btn btn-dark">
            Explorar torneos
          </Link>
        </div>

        {torneos.length > 0 ? (
          <div className="jg-card-grid">
            {torneos.map((t) => (
              <TorneoCard
                key={t.id}
                torneo={t}
                href={`/jugador/torneos/${t.id}`}
                destacado={`${puntosDelJugadorEn(t, pronosticos)} pts`}
              />
            ))}
          </div>
        ) : (
          <section className="bo-card jg-empty">
            <p className="bo-empty-note">Todavía no te inscribiste a ningún torneo.</p>
            <Link href="/jugador/explorar" className="btn btn-dark">
              Buscar un torneo
            </Link>
          </section>
        )}
      </main>
    </div>
  );
}