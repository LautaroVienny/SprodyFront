"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAccesoSupervisor } from "@/lib/supervisor";
import { pillClase, pillVisibilidad } from "@/lib/estado-torneo";
import Paginacion from "@/components/Paginacion";
import { apiListarTorneos } from "@/lib/api";
import type { TorneoCardResponse } from "@/lib/types/torneos";

type Filtro = "Todos" | "Activos" | "Próximos" | "Finalizados";

const filtros: Filtro[] = ["Todos", "Activos", "Próximos", "Finalizados"];


export default function SupervisorTorneos() {
  const router = useRouter();
  const acceso = useAccesoSupervisor();
  const [torneos, setTorneos] = useState<TorneoCardResponse[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("Todos");
  const [busqueda, setBusqueda] = useState("");
  const [paginaActual, setPaginaActual] = useState(1);
  const TORNEOS_POR_PAGINA = 10;

  const supervisor = acceso.estado === "ok" ? acceso.supervisor : null;

    useEffect(() => {
    async function cargarTorneos() {
      try {
        setCargando(true);
        setError(null);
        const res = await apiListarTorneos({ soloMisTorneos: true, limit: 50 });
        setTorneos(res.data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error al cargar los torneos");
      } finally {
        setCargando(false);
      }
    }
    cargarTorneos();
  }, []);

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return torneos.filter((t) => {
      if (texto !== "" && !t.nombre.toLowerCase().includes(texto)) {
        return false;
      }
      return true;
    });
  }, [torneos, busqueda]);

  const totalPaginas = Math.ceil(visibles.length / TORNEOS_POR_PAGINA) || 1;
  const torneosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * TORNEOS_POR_PAGINA;
    return visibles.slice(inicio, inicio + TORNEOS_POR_PAGINA);
  }, [visibles, paginaActual]);

  if (!supervisor) return null;

  return (
    <>
      <div className="bo-page-head">
        <h1>Torneos</h1>
      </div>

      <div className="bo-filter-row">
        <div className="bo-tabs" role="group" aria-label="Filtrar torneos por estado">
          {filtros.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filtro === f}
              onClick={() => {
                setFiltro(f);
                setPaginaActual(1);
              }}
            >
              {f}
            </button>
          ))}
        </div>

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
            placeholder="Buscar torneo…"
            aria-label="Buscar torneo"
          />
        </div>
      </div>

      <section className="bo-card">
        <div className="bo-table-wrap">
          <table className="bo-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Deporte</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Jugadores</th>
                <th>Pozo</th>
              </tr>
            </thead>
            <tbody>
                            {cargando ? (
                <tr>
                  <td colSpan={6} className="bo-table-empty">
                    Cargando torneos asignados...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6} className="bo-table-empty bo-load-error">
                    <span role="alert">{error}</span>
                  </td>
                </tr>
              ) : (
                <>
                  {torneosPaginados.map((t) => {
                    const esPublico = t.visibilidad === "publico";
                    const vis = pillVisibilidad(esPublico);
                    return (
                      <tr
                        key={t.id}
                        className="bo-row-clickable"
                        onClick={() => router.push(`/supervisor/torneos/${t.id}`)}
                      >
                        <td>{t.nombre}</td>
                        <td>{t.deporteNombre}</td>
                        <td>
                          <span className={vis.clase}>{vis.texto}</span>
                        </td>
                        <td>
                          <span className={pillClase("En curso")}>En curso</span>
                        </td>
                        <td>{t.cantidadParticipantes}</td>
                        <td>-</td>
                      </tr>
                    );
                  })}
                  {visibles.length === 0 && (
                    <tr>
                      <td colSpan={6} className="bo-table-empty">
                        {busqueda.trim() !== ""
                          ? "No hay torneos que coincidan con la búsqueda."
                          : "Todavía no tenés torneos asignados."}
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        <Paginacion
          paginaActual={paginaActual}
          totalPaginas={totalPaginas}
          totalElementos={visibles.length}
          porPagina={TORNEOS_POR_PAGINA}
          onCambiarPagina={(pag) => setPaginaActual(pag)}
        />
      </section>
    </>
  );
}