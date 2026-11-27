"use client";

import { MAX_LONGITUD_ALIAS, sanitizarMonto } from "@/lib/validaciones";

export type TipoInscripcion = "gratis" | "costo";

type Props = {
  /** Prefijo de los ids de los inputs ("t" en el alta, "edit-t" en el modal). */
  idPrefix: string;
  tipo: TipoInscripcion;
  onTipo: (tipo: TipoInscripcion) => void;
  /** Monto como texto de solo dígitos (se manda como número). */
  monto: string;
  onMonto: (monto: string) => void;
  alias: string;
  onAlias: (alias: string) => void;
  errorMonto?: string;
  errorAlias?: string;
  /** Texto extra debajo del selector (ej: aviso al editar). */
  hintExtra?: string;
};

/** Selector Gratis / Con costo + monto numérico + alias o CBU/CVU (solo torneos privados). */
export default function CamposInscripcion({
  idPrefix,
  tipo,
  onTipo,
  monto,
  onMonto,
  alias,
  onAlias,
  errorMonto,
  errorAlias,
  hintExtra,
}: Props) {
  const montoNumero = Number(monto);
  return (
    <>
      <div className="bo-field">
        {/* No es un <label>: nombra el grupo de botones, no un control de formulario. */}
        <span className="bo-label" id={`${idPrefix}-inscripcion-label`}>Inscripción</span>
        <div
          className="bo-segmented"
          role="group"
          aria-labelledby={`${idPrefix}-inscripcion-label`}
          aria-describedby={`${idPrefix}-inscripcion-ayuda`}
        >
          <button type="button" aria-pressed={tipo === "gratis"} onClick={() => onTipo("gratis")}>
            Gratis
          </button>
          <button type="button" aria-pressed={tipo === "costo"} onClick={() => onTipo("costo")}>
            Con costo
          </button>
        </div>
        <p className="bo-field-hint" id={`${idPrefix}-inscripcion-ayuda`}>
          {tipo === "gratis"
            ? "Los jugadores se suman sin pagar."
            : "Cada jugador abona el monto antes de participar."}
          {hintExtra ? ` ${hintExtra}` : ""}
        </p>
      </div>

      {tipo === "costo" && (
        <>
          <div className="bo-field">
            <label htmlFor={`${idPrefix}-costo`}>Valor de la inscripción ($)</label>
            <input
              id={`${idPrefix}-costo`}
              className="bo-input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              value={monto}
              // Solo dígitos: se descartan puntos, comas, signos y letras.
              onChange={(e) => onMonto(sanitizarMonto(e.target.value))}
              placeholder="Ej: 5000"
              aria-invalid={Boolean(errorMonto)}
              // El error (si hay) se anuncia junto con la ayuda al enfocar el campo.
              aria-describedby={errorMonto ? `${idPrefix}-costo-error ${idPrefix}-costo-ayuda` : `${idPrefix}-costo-ayuda`}
            />
            {errorMonto && (
              <p className="bo-field-error" id={`${idPrefix}-costo-error`} role="alert">
                {errorMonto}
              </p>
            )}
            <p className="bo-field-hint" id={`${idPrefix}-costo-ayuda`}>
              {montoNumero > 0
                ? `Cada jugador abona $${montoNumero.toLocaleString("es-AR")}.`
                : "Monto en pesos, solo números y sin puntos."}
            </p>
          </div>

          <div className="bo-field">
            <label htmlFor={`${idPrefix}-alias`}>Alias o CBU/CVU de transferencia</label>
            <input
              id={`${idPrefix}-alias`}
              className="bo-input"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={alias}
              // Se recorta antes de limitar el largo: un CBU de 22 dígitos pegado con un espacio
              // adelante no pierde el último dígito (por eso no se usa maxLength, que corta antes).
              onChange={(e) => onAlias(e.target.value.trim().slice(0, MAX_LONGITUD_ALIAS))}
              placeholder="Ej: torneo.sprody.mp"
              aria-invalid={Boolean(errorAlias)}
              aria-describedby={errorAlias ? `${idPrefix}-alias-error ${idPrefix}-alias-ayuda` : `${idPrefix}-alias-ayuda`}
            />
            {errorAlias && (
              <p className="bo-field-error" id={`${idPrefix}-alias-error`} role="alert">
                {errorAlias}
              </p>
            )}
            <p className="bo-field-hint" id={`${idPrefix}-alias-ayuda`}>
              Alias (6 a 20 letras, números, punto o guion) o CBU/CVU de 22 dígitos.
            </p>
          </div>
        </>
      )}
    </>
  );
}
