"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BackofficeHeader from "@/components/BackofficeHeader";
import { TORNEOS, type EstadoTorneo, type Torneo } from "@/data/torneos";

type Filtro = "Todos" | "Activos" | "Próximos" | "Finalizados";

const filtros: Filtro[] = ["Todos", "Activos", "Próximos", "Finalizados"];

function coincideFiltro(torneo: Torneo, filtro: Filtro) {
  if (filtro === "Todos") return true;
  if (filtro === "Activos") return torneo.estado === "En curso";
  if (filtro === "Próximos") return torneo.estado === "Próximo";
  return torneo.estado === "Finalizado";
}

function pillClase(estado: EstadoTorneo) {
  if (estado === "En curso") return "bo-pill bo-pill-lima";
  if (estado === "Finalizado") return "bo-pill bo-pill-dark";
  return "bo-pill";
}

export default function TorneosPage() {
  const router = useRouter();
  const [filtro, setFiltro] = useState<Filtro>("Todos");
  const [busqueda, setBusqueda] = useState("");

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return TORNEOS.filter(
      (t) => coincideFiltro(t, filtro) && (texto === "" || t.nombre.toLowerCase().includes(texto))
    );
  }, [filtro, busqueda]);

  return (
    <div className="bo-page">
      <BackofficeHeader />

      <main className="bo-content wrap">
        <div className="bo-page-head">
          <h1>Torneos</h1>
          <Link href="/backoffice/torneos/nuevo" className="btn btn-dark">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="bo-plus-ic">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Crear torneo
          </Link>
        </div>

        <div className="bo-filter-row">
          <div className="bo-tabs" role="group" aria-label="Filtrar torneos por estado">
            {filtros.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filtro === f}
                onClick={() => setFiltro(f)}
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
              onChange={(e) => setBusqueda(e.target.value)}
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
                  <th>Estado</th>
                  <th>Jugadores</th>
                  <th>Pozo</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((t) => (
                  <tr
                    key={t.id}
                    className="bo-row-clickable"
                    onClick={() => router.push(`/backoffice/torneos/${t.id}`)}
                  >
                    <td>{t.nombre}</td>
                    <td>{t.deporte}</td>
                    <td>
                      <span className={pillClase(t.estado)}>{t.estado}</span>
                    </td>
                    <td>{t.jugadores}</td>
                    <td>{t.pozo}</td>
                  </tr>
                ))}
                {visibles.length === 0 && (
                  <tr>
                    <td colSpan={5} className="bo-table-empty">
                      No hay torneos que coincidan con la búsqueda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}