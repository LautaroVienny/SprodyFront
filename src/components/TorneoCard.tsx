"use client";

import Link from "next/link";
import { useState } from "react";
import type { EstadoTorneo, Torneo } from "@/data/torneos";
import { esFavorito, nombreEquipo, proximoPartido, toggleFavorito } from "@/data/jugador";

function pillClase(estado: EstadoTorneo) {
  if (estado === "En curso") return "bo-pill bo-pill-lima";
  if (estado === "Finalizado") return "bo-pill bo-pill-dark";
  return "bo-pill";
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`jg-fav-icon ${filled ? "jg-fav-icon-active" : ""}`}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? "1.5" : "2"}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

type Props = {
  torneo: Torneo;
  /** Si viene, la tarjeta es un link a esa dirección. */
  href?: string;
  /** Si viene (y no hay href), la tarjeta es un botón. */
  onClick?: () => void;
  /** Texto destacado abajo a la derecha (ej: "12 pts" o "Inscripto"). */
  destacado?: string;
  /** Callback opcional cuando se cambia el estado de favorito. */
  onToggleFavorito?: (torneoId: string, fav: boolean) => void;
};

// Tarjeta de torneo que usan Mis torneos, Explorar torneos y Mi perfil.
export default function TorneoCard({ torneo, href, onClick, destacado, onToggleFavorito }: Props) {
  const proximo = proximoPartido(torneo);
  const [favorito, setFavorito] = useState(() => esFavorito(torneo.id));

  function handleFavoritoClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const nuevo = toggleFavorito(torneo.id);
    setFavorito(nuevo);
    onToggleFavorito?.(torneo.id, nuevo);
  }

  const contenido = (
    <>
      <div className="jg-card-top">
        <span className="jg-card-deporte">{torneo.deporte}</span>
        <div className="jg-card-top-actions">
          <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
          <button
            type="button"
            className={`jg-fav-btn ${favorito ? "jg-fav-btn-active" : ""}`}
            onClick={handleFavoritoClick}
            aria-label={favorito ? "Quitar de favoritos" : "Guardar como favorito"}
            title={favorito ? "Quitar de favoritos" : "Guardar como favorito"}
          >
            <StarIcon filled={favorito} />
          </button>
        </div>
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

      {(torneo.costoInscripcion || torneo.aliasTransferencia) && (
        <div className="jg-card-pago">
          {torneo.costoInscripcion && (
            <div className="jg-card-pago-item">
              <span className="jg-card-pago-label">Inscripción:</span>
              <strong>{torneo.costoInscripcion}</strong>
            </div>
          )}
          {torneo.aliasTransferencia && (
            <div className="jg-card-pago-item">
              <span className="jg-card-pago-label">Alias:</span>
              <span className="jg-card-alias">{torneo.aliasTransferencia}</span>
            </div>
          )}
        </div>
      )}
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
    <div
      role="button"
      tabIndex={0}
      className="jg-card"
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
    >
      {contenido}
    </div>
  );
}