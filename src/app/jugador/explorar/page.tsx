"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import JugadorHeader from "@/components/JugadorHeader";
import TorneoCard from "@/components/TorneoCard";
import Paginacion from "@/components/Paginacion";
import { CloseIcon, SearchIcon } from "@/components/BackofficeIcons";
import type { Torneo } from "@/data/torneos";
import { useAccesoJugador } from "@/lib/jugador-auth";
import {
  estaInscripto,
  inscribirEnTorneo,
  nombreEquipo,
  partidosDe,
  torneosDisponibles,
} from "@/data/jugador";

export default function ExplorarTorneosPage() {
  const router = useRouter();
  const acceso = useAccesoJugador();
  const [busqueda, setBusqueda] = useState("");
  const [ciudadSeleccionada, setCiudadSeleccionada] = useState("Todas");
  const [paginaActual, setPaginaActual] = useState(1);
  const TORNEOS_POR_PAGINA = 12;
  const [torneoAbierto, setTorneoAbierto] = useState<Torneo | null>(null);
  const [toastMensaje, setToastMensaje] = useState<string | null>(null);
  const [, setVersionInscripciones] = useState(0);

  const torneos = torneosDisponibles();

  const ciudadesDisponibles = useMemo(() => {
    const set = new Set<string>();
    torneos.forEach((t) => {
      if (t.ciudad) set.add(t.ciudad);
    });
    return ["Todas", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [torneos]);

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return torneos.filter((t) => {
      const coincideTexto =
        texto === "" ||
        t.nombre.toLowerCase().includes(texto) ||
        t.deporte.toLowerCase().includes(texto) ||
        (t.ciudad && t.ciudad.toLowerCase().includes(texto));
      const coincideCiudad =
        ciudadSeleccionada === "Todas" || t.ciudad === ciudadSeleccionada;
      return coincideTexto && coincideCiudad;
    });
  }, [busqueda, ciudadSeleccionada, torneos]);

  const totalPaginas = Math.ceil(visibles.length / TORNEOS_POR_PAGINA) || 1;
  const torneosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * TORNEOS_POR_PAGINA;
    return visibles.slice(inicio, inicio + TORNEOS_POR_PAGINA);
  }, [visibles, paginaActual]);

  function inscribirme(t: Torneo) {
    inscribirEnTorneo(t.id);
    setVersionInscripciones((v) => v + 1);
    setTorneoAbierto(null);
    setToastMensaje(`¡Te inscribiste correctamente a ${t.nombre}!`);
    setTimeout(() => {
      setToastMensaje(null);
    }, 3000);
  }

  const proximos = torneoAbierto ? partidosDe(torneoAbierto).filter((p) => !p.jugado) : [];
  const yaInscripto = torneoAbierto ? estaInscripto(torneoAbierto.id) : false;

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

        {visibles.length > 0 ? (
          <>
            <div className="jg-card-grid">
              {torneosPaginados.map((t) => (
                <TorneoCard
                  key={t.id}
                  torneo={t}
                  onClick={() => setTorneoAbierto(t)}
                  destacado={estaInscripto(t.id) ? "✓ Inscripto" : undefined}
                  ocultarFavorito={true}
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
              {!torneoAbierto.publico && torneoAbierto.costoInscripcion && (
                <div className="modal-stat">
                  <span className="modal-stat-number">{torneoAbierto.costoInscripcion}</span>
                  <span className="modal-stat-label">Inscripción</span>
                </div>
              )}
            </div>

            {!torneoAbierto.publico && torneoAbierto.aliasTransferencia && (
              <div style={{ marginBottom: "1.2rem", padding: ".75rem 1rem", background: "var(--offwhite)", borderRadius: "10px", fontSize: ".88rem" }}>
                <span style={{ color: "var(--suave-claro)", fontWeight: 600 }}>Transferir inscripción al alias: </span>
                <strong style={{ fontFamily: "monospace", fontSize: ".95rem", background: "var(--blanco)", padding: ".2rem .5rem", borderRadius: "6px", border: "1px solid var(--gris)" }}>
                  {torneoAbierto.aliasTransferencia}
                </strong>
              </div>
            )}

            <h4>Partidos confirmados</h4>
            {proximos.length > 0 ? (
              <ul className="modal-player-list">
                {proximos.map((p) => (
                  <li key={p.id}>
                    {nombreEquipo(torneoAbierto, p.equipoLocalId)} <strong>vs</strong>{" "}
                    {nombreEquipo(torneoAbierto, p.equipoVisitanteId)}
                    <span className="bo-muted"> · {p.fecha} {p.hora}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="bo-empty-note">Todavía no hay partidos confirmados.</p>
            )}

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
      {toastMensaje && (
        <div className="bo-toast" role="status" aria-live="polite">
          <span className="bo-toast-icon">✓</span>
          <span>{toastMensaje}</span>
        </div>
      )}
    </div>
  );
}