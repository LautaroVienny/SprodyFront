"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import JugadorHeader from "@/components/JugadorHeader";
import TorneoCard from "@/components/TorneoCard";
import Paginacion from "@/components/Paginacion";
import { SearchIcon } from "@/components/BackofficeIcons";
import {
  esFavorito,
  getPronosticos,
  puntosDelJugadorEn,
  torneosInscriptos,
} from "@/data/jugador";
import { useAccesoJugador } from "@/lib/jugador-auth";

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ width: 16, height: 16, flexShrink: 0 }}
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

export default function MisTorneosPage() {
  const acceso = useAccesoJugador();
  const [busqueda, setBusqueda] = useState("");
  const [ciudadSeleccionada, setCiudadSeleccionada] = useState("Todas");
  const [priorizarFavoritos, setPriorizarFavoritos] = useState(false);
  const [, setVersionFavoritos] = useState(0);
  const [paginaActual, setPaginaActual] = useState(1);
  const TORNEOS_POR_PAGINA = 12;

  // Escuchar si se cambia un favorito en otra pestaña o pantalla
  useEffect(() => {
    function onCambio() {
      setVersionFavoritos((v) => v + 1);
    }
    window.addEventListener("sprody:favoritos-cambio", onCambio);
    return () => window.removeEventListener("sprody:favoritos-cambio", onCambio);
  }, []);

  const torneosBase = torneosInscriptos();
  const pronosticos = getPronosticos();

  const ciudadesDisponibles = useMemo(() => {
    const set = new Set<string>();
    torneosBase.forEach((t) => {
      if (t.ciudad) set.add(t.ciudad);
    });
    return ["Todas", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [torneosBase]);

  const torneos = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    const filtrados = torneosBase.filter((t) => {
      const coincideTexto =
        texto === "" ||
        t.nombre.toLowerCase().includes(texto) ||
        t.deporte.toLowerCase().includes(texto) ||
        (t.ciudad && t.ciudad.toLowerCase().includes(texto));
      const coincideCiudad =
        ciudadSeleccionada === "Todas" || t.ciudad === ciudadSeleccionada;
      return coincideTexto && coincideCiudad;
    });

    if (priorizarFavoritos) {
      return [...filtrados].sort((a, b) => {
        const favA = esFavorito(a.id) ? 1 : 0;
        const favB = esFavorito(b.id) ? 1 : 0;
        return favB - favA;
      });
    }

    return filtrados;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busqueda, ciudadSeleccionada, priorizarFavoritos, torneosBase]);

  const totalPaginas = Math.ceil(torneos.length / TORNEOS_POR_PAGINA) || 1;
  const torneosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * TORNEOS_POR_PAGINA;
    return torneos.slice(inicio, inicio + TORNEOS_POR_PAGINA);
  }, [torneos, paginaActual]);

  if (acceso.estado !== "ok") return null;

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

        <div className="bo-filter-row" style={{ marginBottom: "1.25rem" }}>
          <div className="bo-search">
            <SearchIcon />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setPaginaActual(1);
              }}
              placeholder="Buscar por nombre, deporte…"
              aria-label="Buscar torneos por nombre"
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
            <label htmlFor="filtro-ciudad-mis-torneos" className="bo-muted" style={{ fontSize: ".85rem", fontWeight: 600 }}>
              Ciudad:
            </label>
            <select
              id="filtro-ciudad-mis-torneos"
              className="bo-input bo-select-pill"
              value={ciudadSeleccionada}
              onChange={(e) => {
                setCiudadSeleccionada(e.target.value);
                setPaginaActual(1);
              }}
              aria-label="Filtrar por ciudad"
            >
              {ciudadesDisponibles.map((c) => (
                <option key={c} value={c}>
                  {c === "Todas" ? "Todas las ciudades" : c}
                </option>
              ))}
            </select>
          </div>

          <div className="bo-tabs">
            <button
              type="button"
              aria-pressed={priorizarFavoritos}
              onClick={() => setPriorizarFavoritos((prev) => !prev)}
              style={{ display: "inline-flex", alignItems: "center", gap: ".45rem" }}
            >
              <StarIcon filled={priorizarFavoritos} />
              {priorizarFavoritos ? "Favoritos primero (Activo)" : "Priorizar favoritos"}
            </button>
          </div>
        </div>

        {torneos.length > 0 ? (
          <>
            <div className="jg-card-grid">
              {torneosPaginados.map((t) => (
                <TorneoCard
                  key={t.id}
                  torneo={t}
                  href={`/jugador/torneos/${t.id}`}
                  destacado={`${puntosDelJugadorEn(t, pronosticos)} pts`}
                  onToggleFavorito={() => setVersionFavoritos((v) => v + 1)}
                />
              ))}
            </div>

            <Paginacion
              paginaActual={paginaActual}
              totalPaginas={totalPaginas}
              totalElementos={torneos.length}
              porPagina={TORNEOS_POR_PAGINA}
              onCambiarPagina={(pag) => setPaginaActual(pag)}
            />
          </>
        ) : (
          <section className="bo-card jg-empty">
            {busqueda ? (
              <p className="bo-empty-note">No encontramos torneos con el nombre ingresado.</p>
            ) : (
              <>
                <p className="bo-empty-note">Todavía no te inscribiste a ningún torneo.</p>
                <Link href="/jugador/explorar" className="btn btn-dark">
                  Buscar un torneo
                </Link>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}