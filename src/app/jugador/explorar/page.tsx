"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import JugadorHeader from "@/components/JugadorHeader";
import TorneoCard from "@/components/TorneoCard";
import Paginacion from "@/components/Paginacion";
import { CloseIcon, SearchIcon } from "@/components/BackofficeIcons";
import type { Torneo } from "@/data/torneos";
import { useAccesoJugador } from "@/lib/jugador-auth";
import { apiListarTorneos, apiUnirseTorneo } from "@/lib/api";
import type { TorneoCardResponse } from "@/lib/types/torneos";
import { formatearCostoInscripcion } from "@/lib/validaciones";
import { MensajeError, mensajeDeError, useErrorModal, useToast } from "@/components/feedback/FeedbackProvider";

export default function ExplorarTorneosPage() {
  const router = useRouter();
  const acceso = useAccesoJugador();
    const [torneos, setTorneos] = useState<TorneoCardResponse[]>([]);
  const [misTorneosIds, setMisTorneosIds] = useState<string[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [ciudadSeleccionada, setCiudadSeleccionada] = useState("Todas");
  const [paginaActual, setPaginaActual] = useState(1);
  const TORNEOS_POR_PAGINA = 12;
  const [torneoAbierto, setTorneoAbierto] = useState<Torneo | null>(null);
  const toast = useToast();

  useEffect(() => {
    async function cargar() {
      try {
        setCargando(true);
        setError(null);
        // Pedimos torneos públicos y además mis torneos para saber si ya estoy inscripto
        const [resPublicos, resMios] = await Promise.all([
          apiListarTorneos({ tipo: "publico", limit: 50 }),
          apiListarTorneos({ soloMisTorneos: true, limit: 50 }).catch(() => ({ data: [] })),
        ]);
        setTorneos(resPublicos.data);
        setMisTorneosIds(resMios.data.map((t) => t.id));
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error al cargar los torneos");
      } finally {
        setCargando(false);
      }
    }
    cargar();
  }, []);

  const ciudadesDisponibles = useMemo(() => {
    const set = new Set<string>();
    torneos.forEach((t) => {
      if (t.ciudad && t.ciudad.trim()) set.add(t.ciudad.trim());
    });
    return ["Todas", ...Array.from(set).sort((a, b) => a.localeCompare(b, "es"))];
  }, [torneos]);

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return torneos.filter((t) => {
      if (ciudadSeleccionada !== "Todas" && t.ciudad !== ciudadSeleccionada) {
        return false;
      }
      if (texto !== "") {
        return (
          t.nombre.toLowerCase().includes(texto) ||
          t.deporteNombre.toLowerCase().includes(texto) ||
          (t.ciudad && t.ciudad.toLowerCase().includes(texto))
        );
      }
      return true;
    });
  }, [busqueda, ciudadSeleccionada, torneos]);

  const totalPaginas = Math.ceil(visibles.length / TORNEOS_POR_PAGINA) || 1;
  const torneosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * TORNEOS_POR_PAGINA;
    return visibles.slice(inicio, inicio + TORNEOS_POR_PAGINA);
  }, [visibles, paginaActual]);

  const [errorInscripcion, setErrorInscripcion] = useErrorModal(torneoAbierto);

  async function inscribirme(t: Torneo) {
    try {
      await apiUnirseTorneo(t.id);
      setMisTorneosIds((prev) => [...prev, t.id]);
      setTorneoAbierto(null);
      toast.exito(`¡Te inscribiste correctamente a ${t.nombre}!`);
    } catch (err: any) {
      setErrorInscripcion(mensajeDeError(err, "Error al inscribirse al torneo"));
    }
  }

  const yaInscripto = torneoAbierto ? misTorneosIds.includes(torneoAbierto.id) : false;

  if (acceso.estado !== "ok") return null;

  return (
    <div className="bo-page">
      <JugadorHeader />

      <main className="bo-content wrap">
        <div className="bo-page-head">
          <h1>Explorar torneos</h1>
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
              aria-label="Buscar torneos por nombre o deporte"
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
            <label htmlFor="filtro-ciudad-explorar" className="bo-muted" style={{ fontSize: ".85rem", fontWeight: 600 }}>
              Ciudad:
            </label>
            <select
              id="filtro-ciudad-explorar"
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
          <p className="bo-empty-note">Cargando torneos disponibles...</p>
        ) : error ? (
          <p className="bo-empty-note bo-load-error" role="alert">{error}</p>
        ) : visibles.length > 0 ? (
          <>
            <div className="jg-card-grid">
              {torneosPaginados.map((t) => {
                const adaptado: Torneo = {
                  id: t.id,
                  nombre: t.nombre,
                  deporte: t.deporteNombre,
                  estado: t.estado === "finalizado" ? "Finalizado" : "En curso",
                  publico: t.visibilidad === "publico",
                  jugadores: t.cantidadParticipantes,
                  pozo: "$0",
                  ciudad: t.ciudad || undefined,
                  direccion: t.complejo || undefined,
                  // Se conserva ausente (no visible) ≠ null (gratis). Hoy Explorar lista solo públicos.
                  costoInscripcion: t.costoInscripcion,
                  aliasTransferencia: t.aliasTransferencia,
                  partidosPendientes: [],
                  equipos: [],
                };
                return (
                  <TorneoCard
                    key={t.id}
                    torneo={adaptado}
                    onClick={() => setTorneoAbierto(adaptado)}
                    destacado={misTorneosIds.includes(t.id) ? "✓ Inscripto" : undefined}
                    ocultarFavorito={true}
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
            <p className="bo-empty-note" style={{ paddingBottom: "1rem" }}>
              No encontramos torneos con esa búsqueda.
            </p>
          </section>
        )}
      </main>

      {torneoAbierto && (
        <div className="modal-overlay" onClick={() => setTorneoAbierto(null)}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label={torneoAbierto.nombre}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setTorneoAbierto(null)}
            >
              <CloseIcon />
            </button>

            <h3>{torneoAbierto.nombre}</h3>
            <p className="bo-muted" style={{ marginTop: "-.6rem" }}>
              {torneoAbierto.deporte} · {torneoAbierto.estado}
            </p>

            <div className="modal-stats">
              <div className="modal-stat">
                <span className="modal-stat-number">{torneoAbierto.pozo}</span>
                <span className="modal-stat-label">Pozo total</span>
              </div>
              <div className="modal-stat">
                <span className="modal-stat-number">{torneoAbierto.jugadores}</span>
                <span className="modal-stat-label">Jugadores</span>
              </div>
              <div className="modal-stat">
                <span className="modal-stat-number">{torneoAbierto.cantidadGanadores ?? 1}</span>
                <span className="modal-stat-label">Premiados</span>
              </div>
              {!torneoAbierto.publico && torneoAbierto.costoInscripcion !== undefined && (
                <div className="modal-stat">
                  <span className="modal-stat-number">{formatearCostoInscripcion(torneoAbierto.costoInscripcion)}</span>
                  <span className="modal-stat-label">Inscripción</span>
                </div>
              )}
            </div>

            {!torneoAbierto.publico && typeof torneoAbierto.costoInscripcion === "number" && torneoAbierto.aliasTransferencia && (
              <div style={{ marginBottom: "1.2rem", padding: ".75rem 1rem", background: "var(--offwhite)", borderRadius: "10px", fontSize: ".88rem" }}>
                <span style={{ color: "var(--suave-claro)", fontWeight: 600 }}>Transferir inscripción al alias: </span>
                <strong style={{ fontFamily: "monospace", fontSize: ".95rem", background: "var(--blanco)", padding: ".2rem .5rem", borderRadius: "6px", border: "1px solid var(--gris)" }}>
                  {torneoAbierto.aliasTransferencia}
                </strong>
              </div>
            )}

            <h4>Partidos confirmados</h4>
            <p className="bo-empty-note">Los partidos se publican en el fixture al iniciar el torneo.</p>

            <MensajeError mensaje={errorInscripcion} />
            <div className="bo-modal-actions">
              {yaInscripto ? (
                <button
                  type="button"
                  className="btn btn-dark btn-block"
                  onClick={() => router.push(`/jugador/torneos/${torneoAbierto.id}`)}
                >
                  Ya estás inscripto · Ir al torneo
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-dark btn-block"
                  onClick={() => inscribirme(torneoAbierto)}
                >
                  Inscribirse
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast de confirmación flotante */}
    </div>
  );
}