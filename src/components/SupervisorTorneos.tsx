"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { torneosDeSupervisor, useAccesoSupervisor } from "@/lib/supervisor";
import { pillClase, pillVisibilidad } from "@/lib/estado-torneo";
import Paginacion from "@/components/Paginacion";
import type { Torneo } from "@/data/torneos";

type Filtro = "Todos" | "Activos" | "Próximos" | "Finalizados";

const filtros: Filtro[] = ["Todos", "Activos", "Próximos", "Finalizados"];

function coincideFiltro(torneo: Torneo, filtro: Filtro) {
  if (filtro === "Todos") return true;
  if (filtro === "Activos") return torneo.estado === "En curso";
  if (filtro === "Próximos") return torneo.estado === "Próximo";
  return torneo.estado === "Finalizado";
}


export default function SupervisorTorneos() {
  const router = useRouter();
  const acceso = useAccesoSupervisor();
  const [filtro, setFiltro] = useState<Filtro>("Todos");
  const [busqueda, setBusqueda] = useState("");
  const [paginaActual, setPaginaActual] = useState(1);
  const TORNEOS_POR_PAGINA = 10;

  const supervisor = acceso.estado === "ok" ? acceso.supervisor : null;

  const visibles = useMemo(() => {
    if (!supervisor) return [];
    const texto = busqueda.trim().toLowerCase();
    return torneosDeSupervisor(supervisor).filter(
      (t) => coincideFiltro(t, filtro) && (texto === "" || t.nombre.toLowerCase().includes(texto))
    );
  }, [supervisor, filtro, busqueda]);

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
              {torneosPaginados.map((t) => {
                const vis = pillVisibilidad(t.publico);
                return (
                  <tr
                    key={t.id}
                    className="bo-row-clickable"
                    onClick={() => router.push(`/supervisor/torneos/${t.id}`)}
                  >
                    <td>{t.nombre}</td>
                    <td>{t.deporte}</td>
                    <td>
                      <span className={vis.clase}>{vis.texto}</span>
                    </td>
                    <td>
                      <span className={pillClase(t.estado)}>{t.estado}</span>
                    </td>
                    <td>{t.jugadores}</td>
                    <td>{t.pozo}</td>
                  </tr>
                );
              })}
              {visibles.length === 0 && (
                <tr>
                  <td colSpan={6} className="bo-table-empty">
                    {busqueda.trim() !== "" || filtro !== "Todos"
                      ? "No hay torneos que coincidan con la búsqueda."
                      : "Todavía no tenés torneos asignados."}
                  </td>
                </tr>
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