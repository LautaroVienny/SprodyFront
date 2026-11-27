"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BackofficeHeader from "@/components/BackofficeHeader";
import { MensajeError } from "@/components/feedback/FeedbackProvider";
import { apiCrearTorneo, apiListarDeportes, apiListarPlantillas } from "@/lib/api";
import type { DeporteResponse, PlantillaResponse } from "@/lib/types/torneos";
import {
  MAX_LONGITUD_ALIAS,
  MAX_LONGITUD_CIUDAD,
  MAX_LONGITUD_DIRECCION,
  MAX_LONGITUD_NOMBRE_TORNEO,
  MAX_LONGITUD_POZO,
  sanitizarTexto,
} from "@/lib/validaciones";

type Visibilidad = "publico" | "privado";
type TipoInscripcion = "gratis" | "costo";

// Monto de inscripción: solo dígitos (pesos enteros), hasta 999.999.999.
const MAX_DIGITOS_MONTO = 9;

function soloDigitos(valor: string): string {
  return valor.replace(/[^0-9]/g, "").replace(/^0+/, "").slice(0, MAX_DIGITOS_MONTO);
}

export default function NuevoTorneoPage() {
  const router = useRouter();

  const [nombre, setNombre] = useState("");
  const [deportes, setDeportes] = useState<DeporteResponse[]>([]);
  const [deporteId, setDeporteId] = useState("");
  const [plantillas, setPlantillas] = useState<PlantillaResponse[]>([]);
  const [plantillaId, setPlantillaId] = useState("");
  const [cargandoCatalogo, setCargandoCatalogo] = useState(true);
  const [visibilidad, setVisibilidad] = useState<Visibilidad>("publico");
  const [cierre, setCierre] = useState("30 min antes del arranque");
  const [premios, setPremios] = useState("Solo al primero");
  const [pozo, setPozo] = useState("");
  const [tipoInscripcion, setTipoInscripcion] = useState<TipoInscripcion>("gratis");
  const [montoInscripcion, setMontoInscripcion] = useState("");
  const [errorMonto, setErrorMonto] = useState("");
  const [aliasTransferencia, setAliasTransferencia] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [direccion, setDireccion] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Deportes desde el back (los ids cambian por ambiente: nunca hardcodearlos).
  useEffect(() => {
    let cancelado = false;
    apiListarDeportes()
      .then((lista) => {
        if (cancelado) return;
        setDeportes(lista);
        setDeporteId((actual) => actual || lista[0]?.id || "");
      })
      .catch((e: Error) => !cancelado && setError(e.message))
      .finally(() => !cancelado && setCargandoCatalogo(false));
    return () => {
      cancelado = true;
    };
  }, []);

  // Plantillas del deporte elegido; por defecto la primera del sistema.
  useEffect(() => {
    if (!deporteId) return;
    let cancelado = false;
    apiListarPlantillas(deporteId)
      .then((lista) => {
        if (cancelado) return;
        setPlantillas(lista);
        const porDefecto = lista.find((p) => p.tipo === "sistema") ?? lista[0];
        setPlantillaId(porDefecto?.id ?? "");
      })
      .catch((e: Error) => !cancelado && setError(e.message));
    return () => {
      cancelado = true;
    };
  }, [deporteId]);

  const plantillasSistema = plantillas.filter((p) => p.tipo === "sistema");
  const plantillasPropias = plantillas.filter((p) => p.tipo === "personalizada");
  const etiquetaPlantilla = (p: PlantillaResponse) =>
    `${p.nombre} (exacto ${p.reglas.resultadoExacto} / ganador ${p.reglas.aciertoGanador})`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const nombreLimpio = sanitizarTexto(nombre, MAX_LONGITUD_NOMBRE_TORNEO);
    const ciudadLimpia = sanitizarTexto(ciudad, MAX_LONGITUD_CIUDAD);
    const direccionLimpia = sanitizarTexto(direccion, MAX_LONGITUD_DIRECCION);

    if (!nombreLimpio) {
      setError("El nombre del torneo es obligatorio.");
      return;
    }

    if (!deporteId) {
      setError("Elegí un deporte.");
      return;
    }

    if (visibilidad === "privado" && tipoInscripcion === "costo" && !(Number(montoInscripcion) > 0)) {
      setErrorMonto("Ingresá el monto de la inscripción (mayor a 0).");
      return;
    }

    let cantidadGanadores = 1;
    if (premios === "Primero y segundo") cantidadGanadores = 2;
    else if (premios === "Primero, segundo y tercero") cantidadGanadores = 3;

    setError("");
    setLoading(true);

    try {
      // Llamada a la API real del backend (POST /torneos)
      const res = await apiCrearTorneo({
        nombre: nombreLimpio,
        deporteId,
        plantillaId: plantillaId || undefined,
        formato: "liga",
        visibilidad,
        cantidadRondas: 5,
        ciudad: ciudadLimpia || undefined,
        complejo: direccionLimpia || undefined,
        puestosConPremio: cantidadGanadores,
      });

      if (res?.id) {
        try {
          localStorage.setItem(`torneo_cierre_${res.id}`, cierre);
        } catch (e) {
          console.error("Error al guardar config de cierre:", e);
        }
      }

      router.push("/backoffice/torneos?creado=1");
    } catch (err: any) {
      setError(err.message || "Error al crear el torneo en el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bo-page">
      <BackofficeHeader />

      <main className="bo-content wrap">
        <p className="bo-breadcrumb">
          <Link href="/backoffice/torneos">Torneos</Link> / <strong>Nuevo torneo</strong>
        </p>

        <MensajeError mensaje={error} />

        <form className="bo-form bo-form-wide" onSubmit={handleSubmit}>
          <div className="bo-form-grid">
            <div className="bo-field">
              <label htmlFor="t-nombre">Nombre del torneo</label>
              <input
                id="t-nombre"
                className="bo-input"
                type="text"
                value={nombre}
                onChange={(e) => {
                  setNombre(e.target.value.slice(0, MAX_LONGITUD_NOMBRE_TORNEO));
                  if (error) setError("");
                }}
                maxLength={MAX_LONGITUD_NOMBRE_TORNEO}
                placeholder="Ej: Torneo Clausura 2026"
                required
              />
              <p className="bo-field-hint">
                Máximo {MAX_LONGITUD_NOMBRE_TORNEO} caracteres ({nombre.length}/{MAX_LONGITUD_NOMBRE_TORNEO}).
              </p>
            </div>

            <div className="bo-field">
              <label htmlFor="t-deporte">Deporte</label>
              <select
                id="t-deporte"
                className="bo-input"
                value={deporteId}
                onChange={(e) => {
                  setPlantillas([]);
                  setPlantillaId("");
                  setDeporteId(e.target.value);
                }}
                disabled={cargandoCatalogo || deportes.length === 0}
              >
                {deportes.length === 0 && (
                  <option value="">{cargandoCatalogo ? "Cargando..." : "No hay deportes disponibles"}</option>
                )}
                {deportes.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="bo-field">
              <label htmlFor="t-ciudad">Ciudad</label>
              <input
                id="t-ciudad"
                className="bo-input"
                type="text"
                value={ciudad}
                onChange={(e) => setCiudad(e.target.value.slice(0, MAX_LONGITUD_CIUDAD))}
                maxLength={MAX_LONGITUD_CIUDAD}
                placeholder="Ej: Baradero, San Pedro, CABA…"
              />
              <p className="bo-field-hint">
                Ciudad o localidad donde se va a disputar el torneo (máx. {MAX_LONGITUD_CIUDAD}).
              </p>
            </div>

            <div className="bo-field">
              <label htmlFor="t-direccion">Complejo / Dirección</label>
              <input
                id="t-direccion"
                className="bo-input"
                type="text"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value.slice(0, MAX_LONGITUD_DIRECCION))}
                maxLength={MAX_LONGITUD_DIRECCION}
                placeholder="Ej: Complejo La Cantera - San Martín 450"
              />
              <p className="bo-field-hint">
                Nombre del predio deportivo o dirección exacta (máx. {MAX_LONGITUD_DIRECCION}).
              </p>
            </div>

            <div className="bo-field">
              <label>Visibilidad</label>
              <div className="bo-segmented" role="group" aria-label="Visibilidad del torneo">
                <button
                  type="button"
                  aria-pressed={visibilidad === "publico"}
                  onClick={() => setVisibilidad("publico")}
                >
                  Público
                </button>
                <button
                  type="button"
                  aria-pressed={visibilidad === "privado"}
                  onClick={() => setVisibilidad("privado")}
                >
                  Privado
                </button>
              </div>
              <p className="bo-field-hint">
                {visibilidad === "privado"
                  ? "Los torneos privados no aparecen en Explorar ni para invitados. Se generará un enlace único para que puedas compartirlo con los jugadores."
                  : "Los torneos públicos son visibles en el buscador y para usuarios invitados."}
              </p>
            </div>

            <div className="bo-field">
              <label htmlFor="t-puntuacion">Tipo de puntuación</label>
              <select
                id="t-puntuacion"
                className="bo-input"
                value={plantillaId}
                onChange={(e) => setPlantillaId(e.target.value)}
                disabled={plantillas.length === 0}
              >
                {plantillas.length === 0 && <option value="">Sin plantilla disponible</option>}
                {plantillasSistema.length > 0 && (
                  <optgroup label="Del sistema">
                    {plantillasSistema.map((p) => (
                      <option key={p.id} value={p.id}>
                        {etiquetaPlantilla(p)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {plantillasPropias.length > 0 && (
                  <optgroup label="Mis plantillas">
                    {plantillasPropias.map((p) => (
                      <option key={p.id} value={p.id}>
                        {etiquetaPlantilla(p)}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div className="bo-field">
              <label htmlFor="t-cierre">Cierre de pronósticos</label>
              <select
                id="t-cierre"
                className="bo-input"
                value={cierre}
                onChange={(e) => setCierre(e.target.value)}
              >
                <option>30 min antes del arranque</option>
                <option>1 hora antes del arranque</option>
                <option>Al arrancar el partido</option>
              </select>
            </div>

            <div className="bo-field">
              <label htmlFor="t-premios">Premios</label>
              <select
                id="t-premios"
                className="bo-input"
                value={premios}
                onChange={(e) => setPremios(e.target.value)}
              >
                <option>Solo al primero</option>
                <option>Primero y segundo</option>
                <option>Primero, segundo y tercero</option>
              </select>
            </div>

            {visibilidad === "publico" ? (
              <div className="bo-field">
                <label htmlFor="t-pozo">Pozo total asignado</label>
                <input
                  id="t-pozo"
                  className="bo-input"
                  type="text"
                  value={pozo}
                  onChange={(e) => setPozo(e.target.value.slice(0, MAX_LONGITUD_POZO))}
                  maxLength={MAX_LONGITUD_POZO}
                  placeholder="Ej: $100.000 o Sin pozo monetario"
                />
                <p className="bo-field-hint">
                  Monto total de premios asignado por el organizador o sponsors (máx. {MAX_LONGITUD_POZO}).
                </p>
              </div>
            ) : (
              <>
                <div className="bo-field">
                  <label id="t-inscripcion-label">Inscripción</label>
                  <div className="bo-segmented" role="group" aria-labelledby="t-inscripcion-label">
                    <button
                      type="button"
                      aria-pressed={tipoInscripcion === "gratis"}
                      onClick={() => {
                        setTipoInscripcion("gratis");
                        setErrorMonto("");
                      }}
                    >
                      Gratis
                    </button>
                    <button
                      type="button"
                      aria-pressed={tipoInscripcion === "costo"}
                      onClick={() => setTipoInscripcion("costo")}
                    >
                      Con costo
                    </button>
                  </div>
                  <p className="bo-field-hint">
                    {tipoInscripcion === "gratis"
                      ? "Los jugadores se suman sin pagar."
                      : "Cada jugador abona el monto antes de participar."}
                  </p>
                </div>

                {tipoInscripcion === "costo" && (
                  <>
                <div className="bo-field">
                  <label htmlFor="t-costo">Valor de la inscripción ($)</label>
                  <input
                    id="t-costo"
                    className="bo-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    value={montoInscripcion}
                    onChange={(e) => {
                      // Solo dígitos: se descartan puntos, comas, signos y letras.
                      setMontoInscripcion(soloDigitos(e.target.value));
                      if (errorMonto) setErrorMonto("");
                    }}
                    placeholder="Ej: 5000"
                    aria-invalid={Boolean(errorMonto)}
                    aria-describedby="t-costo-ayuda"
                  />
                  {errorMonto && <p className="bo-field-error">{errorMonto}</p>}
                  <p className="bo-field-hint" id="t-costo-ayuda">
                    {Number(montoInscripcion) > 0
                      ? `Cada jugador abona $${Number(montoInscripcion).toLocaleString("es-AR")}.`
                      : "Monto en pesos, solo números y sin puntos."}
                  </p>
                </div>

                <div className="bo-field">
                  <label htmlFor="t-alias">Alias de transferencia</label>
                  <input
                    id="t-alias"
                    className="bo-input"
                    type="text"
                    value={aliasTransferencia}
                    onChange={(e) => setAliasTransferencia(e.target.value.slice(0, MAX_LONGITUD_ALIAS))}
                    maxLength={MAX_LONGITUD_ALIAS}
                    placeholder="Ej: torneo.sprody.mp"
                  />
                  <p className="bo-field-hint">
                    Alias bancario o CVU donde los jugadores deben transferir el dinero (máx. {MAX_LONGITUD_ALIAS}).
                  </p>
                </div>
                  </>
                )}
              </>
            )}
          </div>

          <div className="bo-form-actions">
            <button type="submit" className="btn btn-dark btn-block" disabled={loading || cargandoCatalogo || !deporteId}>
              {loading ? "Creando..." : "Crear torneo"}
            </button>
            <Link href="/backoffice" className="btn btn-outline-dark btn-block">
              Volver al inicio
            </Link>
          </div>
        </form>
      </main>
    </div>
  );
}