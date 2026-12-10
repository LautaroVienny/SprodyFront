"use client";

import { useEffect, useMemo, useState } from "react";
import GuestHeader from "@/components/GuestHeader";
import TorneoCard from "@/components/TorneoCard";
import Paginacion from "@/components/Paginacion";
import { apiListarTorneos } from "@/lib/api";
import type { TorneoCardResponse } from "@/lib/types/torneos";
import type { Torneo } from "@/data/torneos";

export default function InvitadoTorneosPage() {
  const [torneos, setTorneos] = useState<TorneoCardResponse[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ciudadSeleccionada, setCiudadSeleccionada] = useState<string>("Todas");
  const [busqueda, setBusqueda] = useState("");
  const [paginaActual, setPaginaActual] = useState(1);
  const TORNEOS_POR_PAGINA = 12;

  useEffect(() => {
    async function cargarTorneosPublicos() {
      try {
        setCargando(true);
        setError(null);
        const res = await apiListarTorneos({ tipo: "publico", limit: 50 });
        setTorneos(res.data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error al cargar torneos");
      } finally {
        setCargando(false);
      }
    }
    cargarTorneosPublicos();
  }, []);

  // Ciudades únicas disponibles
  const ciudadesDisponibles = useMemo(() => {
    const setCiudades = new Set<string>();
    torneos.forEach((t) => {
      if (t.ciudad && t.ciudad.trim()) setCiudades.add(t.ciudad.trim());
    });
    return ["Todas", ...Array.from(setCiudades).sort((a, b) => a.localeCompare(b, "es"))];
  }, [torneos]);

  // Filtrado local por ciudad y texto de búsqueda
  const visibles = useMemo(() => {
    return torneos.filter((t) => {
      if (ciudadSeleccionada !== "Todas" && t.ciudad !== ciudadSeleccionada) {
        return false;
      }
      if (busqueda.trim() !== "") {
        const q = busqueda.toLowerCase();
        return (
          t.nombre.toLowerCase().includes(q) ||
          t.deporteNombre.toLowerCase().includes(q) ||
          (t.ciudad && t.ciudad.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [torneos, ciudadSeleccionada, busqueda]);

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

                {cargando ? (
          <section className="bo-card">
            <p className="bo-empty-note" style={{ padding: "1rem 0" }}>
              Cargando torneos públicos...
            </p>
          </section>
        ) : error ? (
          <section className="bo-card">
            <p className="bo-empty-note bo-load-error" role="alert" style={{ padding: "1rem 0" }}>
              {error}
            </p>
          </section>
        ) : visibles.length > 0 ? (
          <>
            <div className="jg-card-grid">
              {torneosPaginados.map((t) => {
                const torneoAdaptado: Torneo = {
                  id: t.id,
                  nombre: t.nombre,
                  deporte: t.deporteNombre,
                  estado: t.estado === "finalizado" ? "Finalizado" : "En curso",
                  publico: true,
                  jugadores: t.cantidadParticipantes,
                  pozo: "$0",
                  ciudad: t.ciudad || undefined,
                  direccion: t.complejo || undefined,
                  partidosPendientes: [],
                  equipos: [],
                };

                return (
                  <TorneoCard
                    key={t.id}
                    torneo={torneoAdaptado}
                    href={`/invitado/torneos/${t.id}`}
                    ocultarPago
                    ocultarFavorito
                    ocultarPozo
                    ocultarCierre
                  />
                );
              })}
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
              No hay torneos públicos que coincidan con la búsqueda o filtro seleccionado.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}