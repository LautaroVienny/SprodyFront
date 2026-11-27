"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { getTorneo, type Equipo, type Fecha, type PartidoFixture, type Torneo, type EstadoTorneo } from "@/data/torneos";
import { apiListarTorneos, apiListarEquipos, apiListarPartidos } from "@/lib/api";
import { calcularCierreTexto } from "@/lib/cierre";
import FixtureTorneo from "@/components/FixtureTorneo";
import TablaPosicionesTorneo from "@/components/TablaPosicionesTorneo";
import Escudo from "@/components/Escudo";

const TABS = ["Equipos", "Fixture", "Tabla de posiciones"] as const;
type TabId = (typeof TABS)[number];

function slugTab(t: TabId) {
  if (t === "Tabla de posiciones") return "tabla-posiciones";
  return t.toLowerCase();
}

function tabDesdeParam(param: string | null): TabId {
  return TABS.find((t) => slugTab(t) === param) ?? "Equipos";
}

export default function TorneoDetalleInvitado({ id }: { id: string }) {
  const torneoInicial = getTorneo(id);
  const [torneo, setTorneo] = useState<Torneo | null>(torneoInicial ?? null);
  const [cargandoTorneo, setCargandoTorneo] = useState(!torneoInicial);
  const [equipos, setEquipos] = useState<Equipo[]>(torneoInicial?.equipos ?? []);
  const [fixture, setFixture] = useState<Fecha[]>(torneoInicial?.fixture ?? []);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [tab, setTabState] = useState<TabId>(() => tabDesdeParam(searchParams.get("tab")));
  const [equipoAbierto, setEquipoAbierto] = useState<Equipo | null>(null);

  useEffect(() => {
    if (torneoInicial) {
      setTorneo(torneoInicial);
      setEquipos(torneoInicial.equipos ?? []);
      setFixture(torneoInicial.fixture ?? []);
      setCargandoTorneo(false);
      return;
    }

    let montado = true;
    setCargandoTorneo(true);

    apiListarTorneos({ tipo: "publico", limit: 50 })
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
            ciudad: encontrado.ciudad || undefined,
            direccion: encontrado.complejo || undefined,
          };
          setTorneo(torneoAdaptado);
        } else {
          setTorneo(null);
        }
      })
      .catch((err) => {
        console.error("Error al cargar torneo invitado:", err);
        if (montado) setTorneo(null);
      })
      .finally(() => {
        if (montado) setCargandoTorneo(false);
      });

    return () => {
      montado = false;
    };
  }, [id, torneoInicial]);

  // Carga equipos desde la API si es un torneo real
  useEffect(() => {
    if (!id) return;
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(id);
    if (!esUUID) return;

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
  }, [id]);

  // Adaptador de partidos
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

  // Cargar fixture y jornadas desde la API
  useEffect(() => {
    if (!id) return;
    const esUUID = /^[0-9a-fA-F-]{36}$/.test(id);
    if (!esUUID) return;

    async function cargarPartidos() {
      try {
        const res = await apiListarPartidos(id);
        if (!res.data) return;
        const jornadaActual = res.meta.jornada;
        const partidosAdaptados = adaptarPartidos(res.data);
        const jornadasConPartidos = res.meta.jornadas.filter((j) => j.partidos > 0 || j.numero === 1);

        let todasLasJornadas: Fecha[] = [];
        if (jornadasConPartidos.length > 1) {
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
          todasLasJornadas = [{ numero: jornadaActual, partidos: partidosAdaptados }];
        }

        if (todasLasJornadas.length === 0) {
          todasLasJornadas.push({ numero: 1, partidos: partidosAdaptados });
        }

        setFixture(todasLasJornadas);
      } catch (err) {
        console.warn("No se pudieron cargar partidos para invitado:", err);
      }
    }

    cargarPartidos();
  }, [id]);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    setTabState(tabDesdeParam(tabParam));
  }, [id, searchParams]);

  function setTab(t: TabId) {
    setTabState(t);
    const params = new URLSearchParams(searchParams.toString());
    if (t === "Equipos") {
      params.delete("tab");
    } else {
      params.set("tab", slugTab(t));
    }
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

  if (!torneo) {
    return (
      <main className="bo-content wrap">
        <p className="bo-breadcrumb">
          <a
            href="/invitado/torneos"
            onClick={(e) => {
              e.preventDefault();
              window.location.href = "/invitado/torneos";
            }}
          >
            Torneos
          </a>{" "}
          / <strong>No encontrado</strong>
        </p>
        <section className="bo-card">
          <p className="bo-empty-note">
            No encontramos ese torneo. Puede que haya sido eliminado o que el enlace esté mal.
          </p>
          <a
            href="/invitado/torneos"
            className="btn btn-dark"
            style={{ marginTop: "1rem" }}
            onClick={(e) => {
              e.preventDefault();
              window.location.href = "/invitado/torneos";
            }}
          >
            Volver al listado
          </a>
        </section>
      </main>
    );
  }

  return (
    <>
      <main className="bo-content wrap torneo-detalle-content">
        <p className="bo-breadcrumb">
          <a
            href="/invitado/torneos"
            className="bo-breadcrumb-back"
            onClick={(e) => {
              e.preventDefault();
              window.location.href = "/invitado/torneos";
            }}
          >
            ← Torneos
          </a>
        </p>

        <div className="torneo-head">
          <h1>{torneo.nombre}</h1>
        </div>

        {tab === "Equipos" && (
          <section className="bo-card">
            <div className="bo-card-head">
              <h2>Equipos</h2>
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
                        <button
                          type="button"
                          className="btn btn-dark btn-sm"
                          onClick={() => setEquipoAbierto(eq)}
                        >
                          Ver equipo
                        </button>
                      </td>
                    </tr>
                  ))}
                  {equipos.length === 0 && (
                    <tr>
                      <td colSpan={2} className="bo-table-empty">
                        Este torneo todavía no tiene equipos cargados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "Fixture" && (
          <FixtureTorneo fixture={fixture} equipos={equipos} />
        )}

        {tab === "Tabla de posiciones" && (
          <TablaPosicionesTorneo equipos={equipos} fixture={fixture} />
        )}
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
    </>
  );
}
