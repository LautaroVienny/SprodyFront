"use client";

import { useMemo, useState } from "react";
import GuestHeader from "@/components/GuestHeader";
import TorneoCard from "@/components/TorneoCard";
import Paginacion from "@/components/Paginacion";
import { TORNEOS, esVisibleParaInvitados } from "@/data/torneos";

export default function TorneosInvitadoPage() {
  const [busqueda, setBusqueda] = useState("");
  const [ciudadSeleccionada, setCiudadSeleccionada] = useState("Todas");
  const [paginaActual, setPaginaActual] = useState(1);
  const TORNEOS_POR_PAGINA = 12;

  // Lista de ciudades disponibles entre los torneos visibles para invitados
  const ciudadesDisponibles = useMemo(() => {
    const set = new Set<string>();
    TORNEOS.filter(esVisibleParaInvitados).forEach((t) => {
      if (t.ciudad) set.add(t.ciudad);
    });
    return ["Todas", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, []);

  // Un invitado solo ve torneos públicos que ya arrancaron o ya terminaron
  // (los "Próximos" todavía no tienen equipos ni fixture para mostrar).
  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return TORNEOS.filter((t) => {
      if (!esVisibleParaInvitados(t)) return false;
      const coincideTexto =
        texto === "" ||
        t.nombre.toLowerCase().includes(texto) ||
        t.deporte.toLowerCase().includes(texto) ||
        (t.ciudad && t.ciudad.toLowerCase().includes(texto));
      const coincideCiudad =
        ciudadSeleccionada === "Todas" || t.ciudad === ciudadSeleccionada;
      return coincideTexto && coincideCiudad;
    });
  }, [busqueda, ciudadSeleccionada]);

  const totalPaginas = Math.ceil(visibles.length / TORNEOS_POR_PAGINA) || 1;
  const torneosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * TORNEOS_POR_PAGINA;
    return visibles.slice(inicio, inicio + TORNEOS_POR_PAGINA);
  }, [visibles, paginaActual]);

  return (
    <div className="bo-page">
      <GuestHeader />

      <main className="bo-content wrap">
        <div className="bo-page-head">
          <h1>Torneos públicos</h1>
        </div>

        <div className="bo-filter-row" style={{ marginBottom: "1.25rem" }}>
          <div className="bo-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setPaginaActual(1);
              }}
              placeholder="Buscar por nombre, deporte…"
              aria-label="Buscar torneos"
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
            <label htmlFor="filtro-ciudad-invitado" className="bo-muted" style={{ fontSize: ".85rem", fontWeight: 600 }}>
              Ciudad:
            </label>
            <select
              id="filtro-ciudad-invitado"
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
        </div>

        {visibles.length > 0 ? (
          <>
            <div className="jg-card-grid">
              {torneosPaginados.map((t) => (
                <TorneoCard
                  key={t.id}
                  torneo={t}
                  href={`/invitado/torneos/${t.id}`}
                  ocultarPago
                  ocultarFavorito
                  ocultarPozo
                  ocultarCierre
                />
              ))}
            </div>

            <Paginacion
              paginaActual={paginaActual}
              totalPaginas={totalPaginas}
              totalElementos={visibles.length}
              porPagina={TORNEOS_POR_PAGINA}
              onCambiarPagina={(pag) => setPaginaActual(pag)}
            />
          </>
        ) : (
          <section className="bo-card">
            <p className="bo-empty-note" style={{ padding: "1rem 0" }}>
              No hay torneos públicos que coincidan con la búsqueda o ciudad seleccionada.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}