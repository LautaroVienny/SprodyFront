"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { getTorneo, obtenerLinkInvitacionTorneo, type Fecha, type PartidoFixture, type Torneo, type EstadoTorneo, type Equipo } from "@/data/torneos";
import { useAccesoSupervisor } from "@/lib/supervisor";
import { pillClase, pillVisibilidad } from "@/lib/estado-torneo";
import { CopyIcon } from "@/components/BackofficeIcons";
import FixtureTorneo from "@/components/FixtureTorneo";
import ResultadosTorneo, { type ResultadoCargado } from "@/components/ResultadosTorneo";
import TablaPosicionesTorneo from "@/components/TablaPosicionesTorneo";
import { calcularCierreTexto } from "@/lib/cierre";
import { apiListarTorneos, apiCargarResultado, apiListarPartidos, apiListarEquipos, apiEditarPartido } from "@/lib/api";
import { mensajeDeError, MensajeError, useToast } from "@/components/feedback/FeedbackProvider";

const DIAS_SEMANA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

function formatearFechaHora(valorDatetimeLocal: string) {
  const fecha = new Date(valorDatetimeLocal);
  const dia = String(fecha.getDate()).padStart(2, "0");
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const horaStr = `${String(fecha.getHours()).padStart(2, "0")}:${String(fecha.getMinutes()).padStart(2, "0")}`;

  // El cierre de pronósticos es 30 minutos antes del partido.
  const cierreFecha = new Date(fecha.getTime() - 30 * 60000);
  const cierreHora = `${String(cierreFecha.getHours()).padStart(2, "0")}:${String(cierreFecha.getMinutes()).padStart(2, "0")}`;
  const cierreDia = DIAS_SEMANA[cierreFecha.getDay()];

  return {
    fecha: `${dia}/${mes}`,
    hora: `${horaStr} Hs`,
    cierre: `Cierra ${cierreDia} ${cierreHora}`,
  };
}

const TABS = ["Resumen", "Fixture", "Resultados", "Tabla de posiciones"] as const;
type TabId = (typeof TABS)[number];

function slugTab(t: TabId) {
  return t === "Tabla de posiciones" ? "tabla-posiciones" : t.toLowerCase();
}

function tabDesdeParam(param: string | null): TabId {
  return TABS.find((t) => slugTab(t) === param) ?? "Resumen";
}

const RUTA_LISTADO = "/supervisor/torneos";

// Navegación completa (no soft-nav) para que el tab no quede "pegado" al volver a entrar.
function EnlaceCompleto({ className, style, children }: { className?: string; style?: React.CSSProperties; children: ReactNode }) {
  return (
    <a
      href={RUTA_LISTADO}
      className={className}
      style={style}
      onClick={(e) => {
        e.preventDefault();
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = RUTA_LISTADO;
      }}
    >
      {children}
    </a>
  );
}

export default function TorneoDetalleSupervisor({ id }: { id: string }) {
  const acceso = useAccesoSupervisor();
  const torneoInicial = getTorneo(id);
  const [torneo, setTorneo] = useState<Torneo | null>(torneoInicial ?? null);
  const [cargandoTorneo, setCargandoTorneo] = useState(!torneoInicial);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [tab, setTabState] = useState<TabId>(() => tabDesdeParam(searchParams.get("tab")));
  const [fixture, setFixture] = useState<Fecha[]>(torneoInicial?.fixture ?? []);
  const toast = useToast();

  // ---------- "Agregar / Editar partido" ----------
  const [modalPartidoAbierto, setModalPartidoAbierto] = useState(false);
  const [partidoEditandoId, setPartidoEditandoId] = useState<string | null>(null);
  const [partidoAEliminar, setPartidoAEliminar] = useState<PartidoFixture | null>(null);
  const [plLocalId, setPlLocalId] = useState("");
  const [plVisitanteId, setPlVisitanteId] = useState("");
  const [plFechaNum, setPlFechaNum] = useState("nueva");
  const [plDatetime, setPlDatetime] = useState("");
  const [plError, setPlError] = useState<string | null>(null);

  useEffect(() => {
    if (torneoInicial) {
      setTorneo(torneoInicial);
      setFixture(torneoInicial.fixture ?? []);
      setCargandoTorneo(false);
      return;
    }

    let montado = true;
    setCargandoTorneo(true);

    apiListarTorneos({ soloMisTorneos: true })
      .then((res) => {
        if (!montado) return;
        const encontrado = res.data.find((t) => t.id === id);
        if (encontrado) {
          const torneoAdaptado: Torneo = {
            id: encontrado.id,
            nombre: encontrado.nombre,
            estado: "En curso" as EstadoTorneo,
            deporte: encontrado.deporteNombre || "Fútbol",
            pozo: "$0",
            partidosPendientes: [],
            equipos: [],
            fixture: [],
            jugadores: encontrado.cantidadParticipantes,
            publico: encontrado.visibilidad === "publico",
          };
          setTorneo(torneoAdaptado);
        }
      })
      .catch((err) => console.error("Error al buscar torneo en API (supervisor):", err))
      .finally(() => {
        if (montado) setCargandoTorneo(false);
      });

    return () => {
      montado = false;
    };
  }, [id, torneoInicial]);

  const [equipos, setEquipos] = useState<Equipo[]>(torneoInicial?.equipos ?? []);

  const cargarEquipos = () => {
    if (!id) return;
    apiListarEquipos(id)
      .then((data) => {
        let plantelesGuardados: Record<string, string[]> = {};
        try {
          const guardados = localStorage.getItem(`torneo_planteles_${id}`);
          if (guardados) plantelesGuardados = JSON.parse(guardados);
        } catch (e) {
          console.error("Error al leer planteles de localStorage:", e);
        }

        const adaptados: Equipo[] = data.map((eq) => ({
          id: eq.id,
          nombre: eq.nombre,
          puntos: 0,
          jugadores: plantelesGuardados[eq.id] ?? [],
        }));
        setEquipos(adaptados);
      })
      .catch((err) => console.error("Error al cargar equipos:", err));
  };

  const adaptarPartidos = (partidos: any[]): PartidoFixture[] => {
    return partidos.map((m) => {
      let fechaStr = "A confirmar";
      let horaStr = "--:--";
      let cierreStr = "";
      if (m.fecha) {
        const d = new Date(m.fecha);
        fechaStr = d.toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });
        horaStr = d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });

        let cfgCierre: string | null = null;
        try {
          cfgCierre = localStorage.getItem(`torneo_cierre_${id}`);
        } catch {}
        cierreStr = calcularCierreTexto(d, cfgCierre);
      }
      return {
        id: m.id,
        equipoLocalId: m.local.id,
        equipoVisitanteId: m.visitante.id,
        fecha: fechaStr,
        hora: horaStr,
        cierre: cierreStr,
        jugado: m.estado === "jugado",
        golesLocal: m.marcadorLocal ?? undefined,
        golesVisitante: m.marcadorVisitante ?? undefined,
      };
    });
  };

  const cargarPartidosFixture = async (jornada?: number) => {
    if (!id) return;
    try {
      const res = await apiListarPartidos(id, jornada);
      if (!res.data) return;
      const jornadaActual = res.meta.jornada;
      const partidosAdaptados = adaptarPartidos(res.data);

      const jornadasConPartidos = res.meta.jornadas.filter((j) => j.partidos > 0 || j.numero === 1);

      let todasLasJornadas: Fecha[] = [];
      if (!jornada && jornadasConPartidos.length > 1) {
        const otrasJornadas = jornadasConPartidos.filter((j) => j.numero !== jornadaActual && j.partidos > 0);
        const resultadosOtras = await Promise.allSettled(
          otrasJornadas.map((j) => apiListarPartidos(id, j.numero))
        );

        todasLasJornadas = jornadasConPartidos.map((j) => {
          if (j.numero === jornadaActual) {
            return { numero: j.numero, partidos: partidosAdaptados };
          }
          const hallado = resultadosOtras.find(
            (r) => r.status === "fulfilled" && r.value.meta.jornada === j.numero
          );
          if (hallado && hallado.status === "fulfilled" && hallado.value.data) {
            return { numero: j.numero, partidos: adaptarPartidos(hallado.value.data) };
          }
          return { numero: j.numero, partidos: [] };
        });
      } else {
        setFixture((prev) => {
          if (prev.length === 0) {
            return [{ numero: jornadaActual, partidos: partidosAdaptados }];
          }
          const existe = prev.some((f) => f.numero === jornadaActual);
          if (existe) {
            return prev.map((f) => (f.numero === jornadaActual ? { ...f, partidos: partidosAdaptados } : f));
          }
          return [...prev, { numero: jornadaActual, partidos: partidosAdaptados }];
        });
        return;
      }

      if (todasLasJornadas.length === 0) {
        todasLasJornadas.push({ numero: 1, partidos: partidosAdaptados });
      }

      setFixture(todasLasJornadas);
    } catch (err) {
      console.warn("No se encontraron partidos para la jornada:", err);
    }
  };

  useEffect(() => {
    cargarEquipos();
    cargarPartidosFixture();
  }, [id]);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    setTabState(tabDesdeParam(tabParam));
  }, [id, searchParams]);

  if (acceso.estado !== "ok") return null;

  function setTab(t: TabId) {
    setTabState(t);
    const params = new URLSearchParams(searchParams.toString());
    if (t === "Resumen") params.delete("tab");
    else params.set("tab", slugTab(t));
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  if (cargandoTorneo) {
    return (
      <main className="bo-content wrap">
        <section className="bo-card" style={{ textAlign: "center", padding: "3rem" }}>
          <p className="bo-muted">Cargando torneo...</p>
        </section>
      </main>
    );
  }

  // Si no se encuentra en memoria ni en la API del supervisor
  if (!torneo) {
    return (
      <main className="bo-content wrap">
        <p className="bo-breadcrumb">
          <EnlaceCompleto>Torneos</EnlaceCompleto> / <strong>No encontrado</strong>
        </p>
        <section className="bo-card">
          <p className="bo-empty-note">
            No encontramos ese torneo entre los que tenés asignados. Puede que el enlace esté mal.
          </p>
          <EnlaceCompleto className="btn btn-dark" style={{ marginTop: "1rem" }}>
            Volver al listado
          </EnlaceCompleto>
        </section>
      </main>
    );
  }

  const pendientes = fixture.flatMap((f) => f.partidos.filter((p) => !p.jugado).map((p) => ({ ...p, numero: f.numero })));

  function abrirNuevoPartido() {
    setPartidoEditandoId(null);
    setPlLocalId("");
    setPlVisitanteId("");
    const ultimaFecha = fixture.length > 0 ? Math.max(...fixture.map((f) => f.numero)) : null;
    setPlFechaNum(ultimaFecha !== null ? String(ultimaFecha) : "nueva");
    setPlDatetime("");
    setPlError(null);
    setModalPartidoAbierto(true);
  }

  function abrirEditarPartido(p: PartidoFixture) {
    setPartidoEditandoId(p.id);
    setPlLocalId(p.equipoLocalId);
    setPlVisitanteId(p.equipoVisitanteId);
    setPlFechaNum(String(fixture[0]?.numero ?? 1));
    setPlDatetime("");
    setPlError(null);
    setModalPartidoAbierto(true);
  }

  function cerrarNuevoPartido() {
    setModalPartidoAbierto(false);
    setPartidoEditandoId(null);
  }

  function handleCrearPartido(e: React.FormEvent) {
    e.preventDefault();

    if (!plLocalId || !plVisitanteId) {
      setPlError("Elegí el equipo local y el visitante.");
      return;
    }
    if (plLocalId === plVisitanteId) {
      setPlError("El equipo local y el visitante no pueden ser el mismo.");
      return;
    }

    const fechaIso = plDatetime ? new Date(plDatetime).toISOString() : undefined;

    if (partidoEditandoId) {
      const esUUID = /^[0-9a-fA-F-]{36}$/.test(partidoEditandoId);
      if (esUUID && id) {
        apiEditarPartido(id, partidoEditandoId, {
          localId: plLocalId,
          visitanteId: plVisitanteId,
          fecha: fechaIso,
        })
          .then(() => {
            toast.exito("Partido modificado con éxito");
            cerrarNuevoPartido();
            cargarPartidosFixture();
          })
          .catch((err) => {
            setPlError(err.message || "Error al modificar el partido");
          });
        return;
      }

      // Actualización en memoria (si el partido fuera mock)
      const { fecha, hora, cierre } = plDatetime
        ? formatearFechaHora(plDatetime)
        : { fecha: undefined, hora: undefined, cierre: undefined };

      setFixture((prev) =>
        prev.map((f) => ({
          ...f,
          partidos: f.partidos.map((p) =>
            p.id === partidoEditandoId
              ? {
                  ...p,
                  equipoLocalId: plLocalId,
                  equipoVisitanteId: plVisitanteId,
                  ...(fecha ? { fecha } : {}),
                  ...(hora ? { hora } : {}),
                  ...(cierre ? { cierre } : {}),
                }
              : p
          ),
        }))
      );
      toast.exito("Partido modificado con éxito");
      cerrarNuevoPartido();
      return;
    }

    if (!plDatetime) {
      setPlError("Elegí la fecha y hora del partido.");
      return;
    }

    const { fecha, hora, cierre } = formatearFechaHora(plDatetime);
    const nuevoPartido: PartidoFixture = {
      id: `partido-${Date.now()}`,
      equipoLocalId: plLocalId,
      equipoVisitanteId: plVisitanteId,
      fecha,
      hora,
      cierre,
      jugado: false,
    };

    setFixture((prev) => {
      if (plFechaNum === "nueva") {
        const siguienteNumero = prev.length > 0 ? Math.max(...prev.map((f) => f.numero)) + 1 : 1;
        return [...prev, { numero: siguienteNumero, partidos: [nuevoPartido] }];
      }
      const numero = Number(plFechaNum);
      return prev.map((f) => (f.numero === numero ? { ...f, partidos: [...f.partidos, nuevoPartido] } : f));
    });

    toast.exito("Partido agregado al fixture");
    cerrarNuevoPartido();
  }

  function confirmarEliminarPartido() {
    if (!partidoAEliminar) return;
    setFixture((prev) =>
      prev.map((f) => ({
        ...f,
        partidos: f.partidos.filter((p) => p.id !== partidoAEliminar.id),
      }))
    );
    toast.exito("Partido eliminado con éxito");
    setPartidoAEliminar(null);
  }

    async function guardarResultado(partidoId: string, r: ResultadoCargado) {
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(partidoId);
    if (esUUID && id) {
      try {
        await apiCargarResultado(id, partidoId, {
          marcadorLocal: r.golesLocal,
          marcadorVisitante: r.golesVisitante,
        });
        toast.exito("Resultado guardado con éxito");
      } catch (err: any) {
        toast.error(mensajeDeError(err, "Error al guardar el resultado"));
        return;
      }
    }

    setFixture((prev) =>
      prev.map((f) => ({
        ...f,
        partidos: f.partidos.map((p) => (p.id === partidoId ? { ...p, jugado: true, ...r } : p)),
      }))
    );
  }

  return (
    <>
      <main className="bo-content wrap torneo-detalle-content">
        <p className="bo-breadcrumb">
          <EnlaceCompleto className="bo-breadcrumb-back">← Torneos</EnlaceCompleto>
        </p>

        <div className="torneo-head">
          <div style={{ display: "flex", alignItems: "center", gap: ".65rem", flexWrap: "wrap" }}>
            <h1>{torneo.nombre}</h1>
            {(() => {
              const vis = pillVisibilidad(torneo.publico);
              return <span className={vis.clase}>{vis.texto}</span>;
            })()}
          </div>
          <span className={pillClase(torneo.estado)}>{torneo.estado}</span>
        </div>

        {tab === "Resumen" && (
          <>
            {!(torneo.publico ?? true) && (
              <section className="bo-card bo-torneo-link-card" style={{ marginBottom: "1.25rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: ".75rem" }}>
                  <div>
                    <h3 style={{ margin: "0 0 .25rem", fontSize: "1rem" }}>Link de invitación para jugadores</h3>
                    <p className="bo-muted" style={{ margin: 0, fontSize: ".85rem" }}>
                      Este torneo es privado. Compartí este enlace con los jugadores para que puedan acceder e inscribirse.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-lime btn-sm"
                    style={{ display: "inline-flex", alignItems: "center", gap: ".4rem" }}
                    onClick={() => {
                      const link = obtenerLinkInvitacionTorneo(torneo.id);
                      if (navigator?.clipboard?.writeText) {
                        navigator.clipboard.writeText(link).catch(() => {});
                      }
                      toast.exito("¡Link del torneo copiado al portapapeles!");
                    }}
                  >
                    <CopyIcon />
                    Copiar link de invitación
                  </button>
                </div>
                <div style={{ marginTop: ".75rem", padding: ".6rem .85rem", background: "var(--offwhite)", borderRadius: "8px", border: "1px solid var(--gris)", fontSize: ".85rem", color: "var(--carbon)", fontFamily: "monospace", wordBreak: "break-all" }}>
                  {obtenerLinkInvitacionTorneo(torneo.id)}
                </div>
              </section>
            )}

            <div className="bo-kpi-row">
              <div className="bo-kpi">
                <span className="bo-kpi-number">{pendientes.length}</span>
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
                    {pendientes.map((p) => {
                      const l = equipos.find((e) => e.id === p.equipoLocalId)?.nombre ?? "Equipo";
                      const v = equipos.find((e) => e.id === p.equipoVisitanteId)?.nombre ?? "Equipo";
                      return (
                        <tr key={p.id}>
                          <td>
                            {l} vs {v}
                          </td>
                          <td>{p.fecha}</td>
                          <td className="bo-table-action">
                            <button type="button" className="btn btn-dark btn-sm" onClick={() => setTab("Resultados")}>
                              Cargar resultado
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {pendientes.length === 0 && (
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
          </>
        )}

        {tab === "Fixture" && (
          <FixtureTorneo
            fixture={fixture}
            equipos={equipos}
            onAgregarPartido={abrirNuevoPartido}
            onEditarPartido={abrirEditarPartido}
            onEliminarPartido={(p) => setPartidoAEliminar(p)}
          />
        )}
        {tab === "Resultados" && <ResultadosTorneo fixture={fixture} equipos={equipos} onGuardar={guardarResultado} />}
        {tab === "Tabla de posiciones" && <TablaPosicionesTorneo equipos={equipos} fixture={fixture} />}
      </main>

      {/* Pop-up para agregar o editar un partido */}
      {modalPartidoAbierto && (
        <div className="modal-overlay" onClick={cerrarNuevoPartido}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label={partidoEditandoId ? "Editar partido" : "Agregar partido"}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="modal-close" aria-label="Cerrar" onClick={cerrarNuevoPartido}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <h3>{partidoEditandoId ? "Editar partido" : "Agregar partido"}</h3>

            <form onSubmit={handleCrearPartido}>
              <div className="bo-field">
                <label htmlFor="sup-pl-local">Equipo local</label>
                <select
                  id="sup-pl-local"
                  className="bo-input"
                  value={plLocalId}
                  onChange={(e) => setPlLocalId(e.target.value)}
                >
                  <option value="">Elegí un equipo…</option>
                  {equipos.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bo-field">
                <label htmlFor="sup-pl-visitante">Equipo visitante</label>
                <select
                  id="sup-pl-visitante"
                  className="bo-input"
                  value={plVisitanteId}
                  onChange={(e) => setPlVisitanteId(e.target.value)}
                >
                  <option value="">Elegí un equipo…</option>
                  {equipos.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bo-field">
                <label htmlFor="sup-pl-fecha-num">Fecha</label>
                <select
                  id="sup-pl-fecha-num"
                  className="bo-input"
                  value={plFechaNum}
                  onChange={(e) => setPlFechaNum(e.target.value)}
                  disabled={!!partidoEditandoId}
                >
                  {fixture.map((f) => (
                    <option key={f.numero} value={f.numero}>
                      Fecha {f.numero}
                    </option>
                  ))}
                  <option value="nueva">+ Nueva fecha</option>
                </select>
              </div>

              <div className="bo-field">
                <label htmlFor="sup-pl-datetime">
                  Fecha y hora {partidoEditandoId ? "(opcional si no cambia)" : ""}
                </label>
                <input
                  id="sup-pl-datetime"
                  className="bo-input"
                  type="datetime-local"
                  value={plDatetime}
                  onChange={(e) => setPlDatetime(e.target.value)}
                  required={!partidoEditandoId}
                />
              </div>

              <MensajeError mensaje={plError} />

              <div className="modal-form-actions">
                <button type="button" className="btn btn-outline-dark" onClick={cerrarNuevoPartido}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-dark">
                  {partidoEditandoId ? "Guardar cambios" : "Guardar partido"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: confirmar eliminación de partido */}
      {partidoAEliminar && (
        <div className="modal-overlay" onClick={() => setPartidoAEliminar(null)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Eliminar partido"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setPartidoAEliminar(null)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <h3>Eliminar partido</h3>
            <p>
              ¿Estás seguro de que querés eliminar el partido de esta fecha?
            </p>
            <div className="modal-form-actions">
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => setPartidoAEliminar(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmarEliminarPartido}
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      <nav className="torneo-dock" aria-label="Secciones del torneo">
        {TABS.map((t) => (
          <button key={t} type="button" className="torneo-dock-btn" aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
    </>
  );
}