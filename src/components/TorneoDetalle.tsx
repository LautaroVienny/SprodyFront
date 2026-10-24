
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getTorneo, type EstadoTorneo, type Equipo } from "@/data/torneos";
import { buscarJugadores, JUGADORES, type Jugador } from "@/data/jugadores";
import TorneoResultados from "@/components/TorneoResultados";

const TABS = [
  "Resumen",
  "Equipos",
  "Fixture",
  "Resultados",
  "Participantes",
  "Supervisores",
  "Posiciones",
] as const;

type TabId = (typeof TABS)[number];

function slugTab(t: TabId) {
  return t.toLowerCase();
}

function tabDesdeParam(param: string | null): TabId {
  return TABS.find((t) => slugTab(t) === param) ?? "Resumen";
}

function pillClase(estado: EstadoTorneo) {
  if (estado === "En curso") return "bo-pill bo-pill-lima";
  if (estado === "Finalizado") return "bo-pill bo-pill-dark";
  return "bo-pill";
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" />
    </svg>
  );
}

function Escudo({ src, size = "sm" }: { src?: string; size?: "sm" | "lg" }) {
  const clase = size === "lg" ? "modal-team-crest" : "bo-team-crest";
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- es una imagen subida por el admin (data URL), no un asset estático optimizable.
    return <img src={src} alt="" className={clase} />;
  }
  return (
    <span className={`${clase} bo-team-crest-placeholder`} aria-hidden="true">
      <ShieldIcon />
    </span>
  );
}

export default function TorneoDetalle({ id }: { id: string }) {
  const torneo = getTorneo(id);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  
  const [tab, setTabState] = useState<TabId>(() => tabDesdeParam(searchParams.get("tab")));

  function setTab(t: TabId) {
    setTabState(t);
    const params = new URLSearchParams(searchParams.toString());
    if (t === "Resumen") {
      params.delete("tab");
    } else {
      params.set("tab", slugTab(t));
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const [equipoAbierto, setEquipoAbierto] = useState<Equipo | null>(null);
  const [equipos, setEquipos] = useState<Equipo[]>(torneo?.equipos ?? []);

  // Modal de "Nuevo equipo" / "Editar equipo" (comparten el mismo formulario).
  const [modoFormulario, setModoFormulario] = useState<"nuevo" | "editar" | null>(null);
  const [equipoEditandoId, setEquipoEditandoId] = useState<string | null>(null);

  const [nombreEquipo, setNombreEquipo] = useState("");
  const [escudoPreview, setEscudoPreview] = useState<string | undefined>(undefined);
  const [busquedaJugador, setBusquedaJugador] = useState("");
  const [seleccionados, setSeleccionados] = useState<Jugador[]>([]);

  const resultadosJugadores = useMemo(() => {
    const seleccionadosIds = new Set(seleccionados.map((j) => j.id));
    return buscarJugadores(busquedaJugador).filter((j) => !seleccionadosIds.has(j.id));
  }, [busquedaJugador, seleccionados]);

  function resetFormularioEquipo() {
    setNombreEquipo("");
    setEscudoPreview(undefined);
    setBusquedaJugador("");
    setSeleccionados([]);
  }

  function abrirNuevoEquipo() {
    resetFormularioEquipo();
    setEquipoEditandoId(null);
    setModoFormulario("nuevo");
  }

  function abrirEditarEquipo(eq: Equipo) {
    setNombreEquipo(eq.nombre);
    setEscudoPreview(eq.escudo);
    setBusquedaJugador("");
    // Los jugadores del equipo están guardados como "Nombre Apellido" (string). Acá los
    // volvemos a emparejar con la base de jugadores para poder mostrarlos como chips y
    // dejar que se puedan sacar/agregar igual que en "Nuevo equipo".
    const seleccionadosIniciales: Jugador[] = eq.jugadores.map((nombreCompleto, i) => {
      const encontrado = JUGADORES.find((j) => `${j.nombre} ${j.apellido}` === nombreCompleto);
      return encontrado ?? { id: `libre-${eq.id}-${i}`, nombre: nombreCompleto, apellido: "" };
    });
    setSeleccionados(seleccionadosIniciales);
    setEquipoEditandoId(eq.id);
    setModoFormulario("editar");
  }

  function cerrarFormularioEquipo() {
    setModoFormulario(null);
    setEquipoEditandoId(null);
    resetFormularioEquipo();
  }

  function handleEscudoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setEscudoPreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  function agregarJugador(j: Jugador) {
    setSeleccionados((prev) => [...prev, j]);
  }

  function quitarJugador(id: string) {
    setSeleccionados((prev) => prev.filter((j) => j.id !== id));
  }

  function nombresJugadores(lista: Jugador[]) {
    return lista.map((j) => (j.apellido ? `${j.nombre} ${j.apellido}` : j.nombre));
  }

  function handleSubmitEquipo(e: React.FormEvent) {
    e.preventDefault();
    if (!nombreEquipo.trim()) return;

    if (modoFormulario === "editar" && equipoEditandoId) {
      setEquipos((prev) =>
        prev.map((eq) =>
          eq.id === equipoEditandoId
            ? {
                ...eq,
                nombre: nombreEquipo.trim(),
                escudo: escudoPreview,
                jugadores: nombresJugadores(seleccionados),
              }
            : eq
        )
      );
      // TODO: conectar con el backend real para actualizar el equipo.
    } else {
      const nuevo: Equipo = {
        id: `equipo-${Date.now()}`,
        nombre: nombreEquipo.trim(),
        puntos: 0,
        jugadores: nombresJugadores(seleccionados),
        escudo: escudoPreview,
      };
      // TODO: conectar con el backend real para crear el equipo.
      setEquipos((prev) => [...prev, nuevo]);
    }
    cerrarFormularioEquipo();
  }

  function equipoPorId(idEquipo: string): Equipo | undefined {
    return equipos.find((e) => e.id === idEquipo);
  }

  if (!torneo) {
    return (
      <main className="bo-content wrap">
        <p className="bo-breadcrumb">
          <Link href="/backoffice/torneos">Torneos</Link> / <strong>No encontrado</strong>
        </p>
        <section className="bo-card">
          <p className="bo-empty-note">
            No encontramos ese torneo. Puede que haya sido eliminado o que el enlace esté mal.
          </p>
          <Link href="/backoffice/torneos" className="btn btn-dark" style={{ marginTop: "1rem" }}>
            Volver al listado
          </Link>
        </section>
      </main>
    );
  }

  return (
    <>
      <main className="bo-content wrap torneo-detalle-content">
        <p className="bo-breadcrumb">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- navegación completa (no soft-nav) a propósito, ver comentario de abajo. */}
          <a
            href="/backoffice/torneos"
            onClick={(e) => {
              e.preventDefault();
              window.location.href = "/backoffice/torneos";
            }}
          >
            Torneos
          </a>{" "}
          / <strong>{torneo.nombre}</strong>
        </p>

        <div className="torneo-head">
          <h1>{torneo.nombre}</h1>
          <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
        </div>

        {tab === "Resumen" && (
          <>
            <div className="bo-kpi-row">
              <div className="bo-kpi">
                <span className="bo-kpi-number">{torneo.partidosPendientes.length}</span>
                <span className="bo-kpi-label">Partidos sin resultado cargado</span>
              </div>
              <div className="bo-kpi">
                <span className="bo-kpi-number">{torneo.pozo}</span>
                <span className="bo-kpi-label">Pozo total</span>
              </div>
              <div className="bo-kpi">
                <span className="bo-kpi-number">{torneo.jugadores}</span>
                <span className="bo-kpi-label">Jugadores</span>
              </div>
            </div>

            <section className="bo-card">
              <h2>Pendientes de resultado</h2>
              <div className="bo-table-wrap">
                <table className="bo-table">
                  <thead>
                    <tr>
                      <th>Partido</th>
                      <th>Fecha</th>
                      <th aria-hidden="true"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {torneo.partidosPendientes.map((p, i) => (
                      <tr key={i}>
                        <td>{p.partido}</td>
                        <td>{p.fecha}</td>
                        <td className="bo-table-action">
                          <button type="button" className="btn btn-dark btn-sm">
                            Cargar resultado
                          </button>
                        </td>
                      </tr>
                    ))}
                    {torneo.partidosPendientes.length === 0 && (
                      <tr>
                        <td colSpan={3} className="bo-table-empty">
                          No hay partidos pendientes de cargar.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bo-card bo-danger-zone">
              <h2>Eliminar torneo</h2>
              <p>
                Esta acción no se puede deshacer. Se van a borrar todos los partidos, resultados y
                pronósticos cargados de este torneo.
              </p>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  const ok = window.confirm(
                    `¿Seguro que querés eliminar "${torneo.nombre}"? Esta acción no se puede deshacer.`
                  );
                  if (ok) {
                    // TODO: conectar con el backend real para eliminar el torneo.
                  }
                }}
              >
                Eliminar torneo
              </button>
            </section>
          </>
        )}

        {tab === "Equipos" && (
          <section className="bo-card">
            <div className="bo-card-head">
              <h2>Equipos</h2>
              <button type="button" className="btn btn-dark btn-sm" onClick={abrirNuevoEquipo}>
                + Agregar equipo
              </button>
            </div>
            <div className="bo-table-wrap">
              <table className="bo-table">
                <thead>
                  <tr>
                    <th>Equipos</th>
                    <th aria-hidden="true"></th>
                  </tr>
                </thead>
                <tbody>
                  {equipos.map((eq) => (
                    <tr key={eq.id}>
                      <td>
                        <div className="bo-team-cell">
                          <Escudo src={eq.escudo} />
                          <span>{eq.nombre}</span>
                        </div>
                      </td>
                      <td className="bo-table-action">
                        <div className="bo-table-action-group">
                          <button
                            type="button"
                            className="btn btn-outline-dark btn-sm"
                            onClick={() => abrirEditarEquipo(eq)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn-dark btn-sm"
                            onClick={() => setEquipoAbierto(eq)}
                          >
                            Ver equipo
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {equipos.length === 0 && (
                    <tr>
                      <td colSpan={2} className="bo-table-empty">
                        Todavía no agregaste equipos a este torneo.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "Fixture" && (
          <section className="bo-card fixture-card">
            <div className="bo-card-head">
              <h2>Fixture</h2>
              <button type="button" className="btn btn-dark btn-sm">
                + Agregar partido
              </button>
            </div>

            <div className="fixture-content">
              {(torneo.fixture ?? []).map((fecha) => (
                <div key={fecha.numero} className="fixture-fecha">
                  <div className="fixture-fecha-head">Fecha {fecha.numero}</div>

                  <ul className="fixture-partidos">
                    {fecha.partidos.map((p) => {
                      const local = equipoPorId(p.equipoLocalId);
                      const visitante = equipoPorId(p.equipoVisitanteId);
                      return (
                        <li key={p.id} className="fixture-partido">
                          <div className="fixture-partido-row">
                            <div className="fixture-equipo fixture-equipo-local">
                              <Escudo src={local?.escudo} />
                              <span>{local?.nombre ?? "Equipo"}</span>
                            </div>

                            <div className="fixture-centro">
                              {p.jugado ? (
                                <span className="fixture-resultado">
                                  {p.golesLocal} - {p.golesVisitante}
                                </span>
                              ) : (
                                <>
                                  <span className="fixture-fecha-hora">{p.fecha}</span>
                                  <span className="fixture-hora">{p.hora}</span>
                                </>
                              )}
                            </div>

                            <div className="fixture-equipo fixture-equipo-visitante">
                              <span>{visitante?.nombre ?? "Equipo"}</span>
                              <Escudo src={visitante?.escudo} />
                            </div>
                          </div>

                          <div className="fixture-estado">
                            {p.jugado ? (
                              <span className="bo-pill bo-pill-dark">Finalizado</span>
                            ) : (
                              <span className="fixture-cierre-pill">{p.cierre}</span>
                            )}
                          </div>

                          {p.jugado && p.goleadores && p.goleadores.length > 0 && (
                            <div className="fixture-goleadores">
                              <h5>Goles</h5>
                              <ul>
                                {p.goleadores.map((g, i) => (
                                  <li key={i}>
                                    ⚽ {g.jugador}{" "}
                                    <span className="fixture-goleador-equipo">
                                      ({equipoPorId(g.equipoId)?.nombre ?? ""})
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}

              {(torneo.fixture ?? []).length === 0 && (
                <p className="bo-empty-note">Todavía no se cargó el fixture de este torneo.</p>
              )}
            </div>
          </section>
        )}

        {tab === "Resultados" && <TorneoResultados id={id} />}
        {tab !== "Resumen" && tab !== "Equipos" && tab !== "Fixture" && tab !== "Resultados" && (          
            <section className="bo-card">
            <p className="bo-empty-note">
              Esta sección todavía no está lista. Próximamente vas a poder gestionar{" "}
              {tab.toLowerCase()} desde acá.
            </p>
          </section>
        )}

        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- navegación completa (no soft-nav), por el mismo motivo que la breadcrumb de arriba. */}
        <a
          href="/backoffice/torneos"
          className="btn btn-outline-dark"
          style={{ marginTop: ".5rem" }}
          onClick={(e) => {
            // Navegación completa (no soft-nav), por el mismo motivo que la breadcrumb de arriba.
            e.preventDefault();
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.href = "/backoffice/torneos";
          }}
        >
          Volver al inicio
        </a>
      </main>

      <nav className="torneo-dock" aria-label="Secciones del torneo">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className="torneo-dock-btn"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>

      {equipoAbierto && (
        <div className="modal-overlay" onClick={() => setEquipoAbierto(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label={`Datos de ${equipoAbierto.nombre}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setEquipoAbierto(null)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <div className="modal-team-head">
              <Escudo src={equipoAbierto.escudo} size="lg" />
              <h3>{equipoAbierto.nombre}</h3>
            </div>

            <div className="modal-stats">
              <div className="modal-stat">
                <span className="modal-stat-number">{equipoAbierto.puntos}</span>
                <span className="modal-stat-label">Puntos</span>
              </div>
              <div className="modal-stat">
                <span className="modal-stat-number">{equipoAbierto.jugadores.length}</span>
                <span className="modal-stat-label">Jugadores</span>
              </div>
            </div>

            <h4>Plantel</h4>
            {equipoAbierto.jugadores.length > 0 ? (
              <ul className="modal-player-list">
                {equipoAbierto.jugadores.map((j) => (
                  <li key={j}>{j}</li>
                ))}
              </ul>
            ) : (
              <p className="bo-empty-note">Todavía no se cargaron jugadores para este equipo.</p>
            )}
          </div>
        </div>
      )}

      {modoFormulario && (
        <div className="modal-overlay" onClick={cerrarFormularioEquipo}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label={modoFormulario === "editar" ? "Editar equipo" : "Nuevo equipo"}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="modal-close" aria-label="Cerrar" onClick={cerrarFormularioEquipo}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <h3>{modoFormulario === "editar" ? "Editar equipo" : "Nuevo equipo"}</h3>

            <form onSubmit={handleSubmitEquipo}>
              <div className="bo-field">
                <label htmlFor="eq-nombre">Nombre del equipo</label>
                <input
                  id="eq-nombre"
                  className="bo-input"
                  type="text"
                  value={nombreEquipo}
                  onChange={(e) => setNombreEquipo(e.target.value)}
                  placeholder="Ej: Los Pibes FC"
                  required
                />
              </div>

              <div className="bo-field">
                <label>Escudo</label>
                <div className="escudo-uploader">
                  <Escudo src={escudoPreview} size="lg" />
                  <div className="escudo-uploader-actions">
                    <label className="btn btn-outline-dark btn-sm escudo-upload-btn">
                      {escudoPreview ? "Cambiar imagen" : "Subir imagen"}
                      <input type="file" accept="image/*" hidden onChange={handleEscudoChange} />
                    </label>
                    {escudoPreview && (
                      <button
                        type="button"
                        className="btn-text-danger"
                        onClick={() => setEscudoPreview(undefined)}
                      >
                        Quitar imagen
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="bo-field">
                <label htmlFor="eq-buscar-jugador">Jugadores</label>

                {seleccionados.length > 0 && (
                  <ul className="jugador-chip-list">
                    {seleccionados.map((j) => (
                      <li key={j.id} className="jugador-chip">
                        {j.apellido ? `${j.nombre} ${j.apellido}` : j.nombre}
                        <button
                          type="button"
                          aria-label={`Quitar a ${j.nombre}${j.apellido ? ` ${j.apellido}` : ""}`}
                          onClick={() => quitarJugador(j.id)}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="bo-search jugador-search">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="M21 21l-4.3-4.3" />
                  </svg>
                  <input
                    id="eq-buscar-jugador"
                    type="search"
                    value={busquedaJugador}
                    onChange={(e) => setBusquedaJugador(e.target.value)}
                    placeholder="Buscar por nombre y apellido…"
                  />
                </div>

                <div className="jugador-resultados">
                  {resultadosJugadores.map((j) => (
                    <button
                      key={j.id}
                      type="button"
                      className="jugador-resultado-row"
                      onClick={() => agregarJugador(j)}
                    >
                      <span>
                        {j.nombre} {j.apellido}
                      </span>
                      <span className="jugador-add-ic" aria-hidden="true">
                        +
                      </span>
                    </button>
                  ))}
                  {resultadosJugadores.length === 0 && (
                    <p className="bo-empty-note">No encontramos jugadores con ese nombre.</p>
                  )}
                </div>
              </div>

              <button type="submit" className="btn btn-dark btn-block" style={{ marginTop: ".5rem" }}>
                {modoFormulario === "editar" ? "Guardar cambios" : "Crear equipo"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}