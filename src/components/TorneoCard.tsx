"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { EstadoTorneo, Torneo } from "@/data/torneos";
import { esFavorito, nombreEquipo, proximoPartido, toggleFavorito } from "@/data/jugador";
import { pillVisibilidad } from "@/lib/estado-torneo";
import { formatearCostoInscripcion } from "@/lib/validaciones";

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
  /** Ocultar sección de datos bancarios / inscripción (por ejemplo en rol invitado). */
  ocultarPago?: boolean;
  /** Ocultar botón de favoritos (por ejemplo en rol invitado donde no hay sesión de jugador). */
  ocultarFavorito?: boolean;
  /** Ocultar pozo del torneo (para rol invitado). */
  ocultarPozo?: boolean;
  /** Ocultar horario de cierre de pronósticos/apuestas (para rol invitado). */
  ocultarCierre?: boolean;
  /** Callback opcional cuando se cambia el estado de favorito. */
  onToggleFavorito?: (torneoId: string, fav: boolean) => void;
};

// Tarjeta de torneo que usan Mis torneos, Explorar torneos, Mi perfil y Torneos públicos (invitado).
export default function TorneoCard({
  torneo,
  href,
  onClick,
  destacado,
  ocultarPago = false,
  ocultarFavorito = false,
  ocultarPozo = false,
  ocultarCierre = false,
  onToggleFavorito,
}: Props) {
  const proximo = proximoPartido(torneo);
  const [favorito, setFavorito] = useState(() => (!ocultarFavorito ? esFavorito(torneo.id) : false));

  // Sincronizar el estado del favorito si cambia desde otra pantalla o componente
  useEffect(() => {
    if (ocultarFavorito) return;
    function sincronizar() {
      setFavorito(esFavorito(torneo.id));
    }
    sincronizar();
    window.addEventListener("sprody:favoritos-cambio", sincronizar);
    return () => window.removeEventListener("sprody:favoritos-cambio", sincronizar);
  }, [torneo.id, ocultarFavorito]);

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
        <div className="jg-card-top-info">
          <span className="jg-card-deporte">{torneo.deporte}</span>
          {torneo.ciudad && (
            <span className="jg-card-ciudad">{torneo.ciudad}</span>
          )}
        </div>
        <div className="jg-card-top-actions">
          {(() => {
            const vis = pillVisibilidad(torneo.publico);
            return <span className={vis.clase}>{vis.texto}</span>;
          })()}
          <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
          {!ocultarFavorito && (
            <button
              type="button"
              className={`jg-fav-btn ${favorito ? "jg-fav-btn-active" : ""}`}
              onClick={handleFavoritoClick}
              aria-label={favorito ? "Quitar de favoritos" : "Guardar como favorito"}
              title={favorito ? "Quitar de favoritos" : "Guardar como favorito"}
            >
              <StarIcon filled={favorito} />
            </button>
          )}
        </div>
      </div>

      <h3 className="jg-card-title">{torneo.nombre}</h3>

      <p className="jg-card-proximo">
        {proximo ? (
          <>
            Próximo partido: {nombreEquipo(torneo, proximo.equipoLocalId)} vs{" "}
            {nombreEquipo(torneo, proximo.equipoVisitanteId)}
            {!ocultarCierre && <span className="jg-card-cierre">{proximo.cierre}</span>}
          </>
        ) : (
          "No hay partidos pendientes para disputar."
        )}
      </p>

      <div className="jg-card-bottom">
        {!ocultarPozo ? (
          <span>
            Pozo: <strong>{torneo.pozo}</strong>
          </span>
        ) : (
          <span style={{ fontSize: "0.82rem", color: "var(--suave-claro)", fontWeight: 600 }}>
            👥 {torneo.jugadores} {torneo.jugadores === 1 ? "inscripto" : "inscriptos"}
          </span>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
          {!ocultarPozo && (
            <span style={{ fontSize: "0.82rem", color: "var(--suave-claro)", fontWeight: 600 }}>
              👥 {torneo.jugadores}
            </span>
          )}
          {destacado && <span className="jg-card-destacado">{destacado}</span>}
        </div>
      </div>

      {/* Clave ausente (sin sesión) = no se muestra nada; null = gratis. */}
      {!ocultarPago && !torneo.publico && (torneo.costoInscripcion !== undefined || torneo.direccion) && (
        <div className="jg-card-pago">
          {torneo.costoInscripcion === null && (
            <div className="jg-card-pago-item">
              <span className="jg-card-pago-label">Inscripción gratis</span>
            </div>
          )}
          {typeof torneo.costoInscripcion === "number" && (
            <div className="jg-card-pago-item">
              <span className="jg-card-pago-label">Inscripción:</span>
              <strong>{formatearCostoInscripcion(torneo.costoInscripcion)}</strong>
            </div>
          )}
          {typeof torneo.costoInscripcion === "number" && torneo.aliasTransferencia && (
            <div className="jg-card-pago-item">
              <span className="jg-card-pago-label">Alias:</span>
              <span className="jg-card-alias">{torneo.aliasTransferencia}</span>
            </div>
          )}
          {torneo.direccion && (
            <div className="jg-card-pago-item jg-card-direccion-item">
              <span className="jg-card-pago-label">Dirección:</span>
              <span className="jg-card-direccion" title={torneo.direccion}>{torneo.direccion}</span>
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