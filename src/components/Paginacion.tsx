"use client";

type PaginacionProps = {
  paginaActual: number;
  totalPaginas: number;
  totalElementos: number;
  porPagina: number;
  onCambiarPagina: (pagina: number) => void;
};

export default function Paginacion({
  paginaActual,
  totalPaginas,
  totalElementos,
  porPagina,
  onCambiarPagina,
}: PaginacionProps) {
  if (totalPaginas <= 1 && totalElementos <= porPagina) {
    return null;
  }

  const desde = (paginaActual - 1) * porPagina + 1;
  const hasta = Math.min(paginaActual * porPagina, totalElementos);

  // Calcular las páginas a mostrar (ej: 1, 2, 3...)
  const paginas: number[] = [];
  for (let i = 1; i <= totalPaginas; i++) {
    // Si hay muchas páginas, mostrar un rango inteligente
    if (
      i === 1 ||
      i === totalPaginas ||
      (i >= paginaActual - 1 && i <= paginaActual + 1)
    ) {
      paginas.push(i);
    }
  }

  return (
    <div className="bo-paginacion-wrapper">
      <span className="bo-paginacion-info">
        Mostrando <strong>{desde}</strong> a <strong>{hasta}</strong> de{" "}
        <strong>{totalElementos}</strong> resultados
      </span>

      <div className="bo-paginacion-controles">
        <button
          type="button"
          className="btn btn-outline-dark btn-sm bo-paginacion-btn"
          disabled={paginaActual <= 1}
          onClick={() => onCambiarPagina(paginaActual - 1)}
          aria-label="Página anterior"
        >
          ← Anterior
        </button>

        <div className="bo-paginacion-numeros">
          {paginas.map((p, index) => {
            const anterior = paginas[index - 1];
            const haySalto = anterior && p - anterior > 1;

            return (
              <span key={p} className="bo-paginacion-item">
                {haySalto && <span className="bo-paginacion-puntos">...</span>}
                <button
                  type="button"
                  className={`bo-paginacion-num ${p === paginaActual ? "activo" : ""}`}
                  onClick={() => onCambiarPagina(p)}
                  aria-current={p === paginaActual ? "page" : undefined}
                >
                  {p}
                </button>
              </span>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-outline-dark btn-sm bo-paginacion-btn"
          disabled={paginaActual >= totalPaginas}
          onClick={() => onCambiarPagina(paginaActual + 1)}
          aria-label="Página siguiente"
        >
          Siguiente →
        </button>
      </div>
    </div>
  );
}
