"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import GuestHeader from "@/components/GuestHeader";
import { TORNEOS, esVisibleParaInvitados, type EstadoTorneo } from "@/data/torneos";

function pillClase(estado: EstadoTorneo) {
  if (estado === "En curso") return "bo-pill bo-pill-lima";
  if (estado === "Finalizado") return "bo-pill bo-pill-dark";
  return "bo-pill";
}

export default function TorneosInvitadoPage() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");

  // Un invitado solo ve torneos públicos que ya arrancaron o ya terminaron
  // (los "Próximos" todavía no tienen equipos ni fixture para mostrar).
  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return TORNEOS.filter(
      (t) => esVisibleParaInvitados(t) && (texto === "" || t.nombre.toLowerCase().includes(texto))
    );
  }, [busqueda]);

  return (
    <div className="bo-page">
      <GuestHeader />

      <main className="bo-content wrap">
        <div className="bo-page-head">
          <h1>Torneos públicos</h1>
        </div>

        <div className="bo-filter-row">
          <p className="bo-empty-note" style={{ margin: 0 }}>
            Entrá a un torneo para ver sus equipos, el fixture y la tabla de posiciones.
          </p>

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
                </tr>
              </thead>
              <tbody>
                {visibles.map((t) => (
                  <tr
                    key={t.id}
                    className="bo-row-clickable"
                    tabIndex={0}
                    onClick={() => router.push(`/invitado/torneos/${t.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") router.push(`/invitado/torneos/${t.id}`);
                    }}
                  >
                    <td>{t.nombre}</td>
                    <td>{t.deporte}</td>
                    <td>
                      <span className={pillClase(t.estado)}>{t.estado}</span>
                    </td>
                    <td>{t.jugadores}</td>
                  </tr>
                ))}
                {visibles.length === 0 && (
                  <tr>
                    <td colSpan={4} className="bo-table-empty">
                      No hay torneos públicos que coincidan con la búsqueda.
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