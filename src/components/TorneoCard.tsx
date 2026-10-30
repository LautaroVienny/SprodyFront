"use client";

import Link from "next/link";
import type { EstadoTorneo, Torneo } from "@/data/torneos";
import { nombreEquipo, proximoPartido } from "@/data/jugador";

function pillClase(estado: EstadoTorneo) {
  if (estado === "En curso") return "bo-pill bo-pill-lima";
  if (estado === "Finalizado") return "bo-pill bo-pill-dark";
  return "bo-pill";
}

type Props = {
  torneo: Torneo;
  /** Si viene, la tarjeta es un link a esa dirección. */
  href?: string;
  /** Si viene (y no hay href), la tarjeta es un botón. */
  onClick?: () => void;
  /** Texto destacado abajo a la derecha (ej: "12 pts" o "Inscripto"). */
  destacado?: string;
};

// Tarjeta de torneo que usan Mis torneos, Explorar torneos y Mi perfil.
export default function TorneoCard({ torneo, href, onClick, destacado }: Props) {
  const proximo = proximoPartido(torneo);

  const contenido = (
    <>
      <div className="jg-card-top">
        <span className="jg-card-deporte">{torneo.deporte}</span>
        <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
      </div>

      <h3 className="jg-card-title">{torneo.nombre}</h3>

      <p className="jg-card-proximo">
        {proximo ? (
          <>
            Próximo partido: {nombreEquipo(torneo, proximo.equipoLocalId)} vs{" "}
            {nombreEquipo(torneo, proximo.equipoVisitanteId)}
            <span className="jg-card-cierre">{proximo.cierre}</span>
          </>
        ) : (
          "No hay partidos pendientes para pronosticar."
        )}
      </p>

      <div className="jg-card-bottom">
        <span>
          Pozo: <strong>{torneo.pozo}</strong>
        </span>
        {destacado && <span className="jg-card-destacado">{destacado}</span>}
      </div>
    </>
  );

  if (href) {
    return (
      <Link href={href} className="jg-card">
        {contenido}
      </Link>
    );
  }

  return (
    <button type="button" className="jg-card" onClick={onClick}>
      {contenido}
    </button>
  );
}