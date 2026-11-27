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
        <label id={`${idPrefix}-inscripcion-label`}>Inscripción</label>
        <div className="bo-segmented" role="group" aria-labelledby={`${idPrefix}-inscripcion-label`}>
          <button type="button" aria-pressed={tipo === "gratis"} onClick={() => onTipo("gratis")}>
            Gratis
          </button>
          <button type="button" aria-pressed={tipo === "costo"} onClick={() => onTipo("costo")}>
            Con costo
          </button>
        </div>
        <p className="bo-field-hint">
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
              aria-describedby={`${idPrefix}-costo-ayuda`}
            />
            {errorMonto && <p className="bo-field-error">{errorMonto}</p>}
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
              onChange={(e) => onAlias(e.target.value.slice(0, MAX_LONGITUD_ALIAS))}
              maxLength={MAX_LONGITUD_ALIAS}
              placeholder="Ej: torneo.sprody.mp"
              aria-invalid={Boolean(errorAlias)}
              aria-describedby={`${idPrefix}-alias-ayuda`}
            />
            {errorAlias && <p className="bo-field-error">{errorAlias}</p>}
            <p className="bo-field-hint" id={`${idPrefix}-alias-ayuda`}>
              Alias (6 a 20 letras, números, punto o guion) o CBU/CVU de 22 dígitos.
            </p>
          </div>
        </>
      )}
    </>
  );
}
