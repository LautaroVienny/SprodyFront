"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import BackofficeHeader from "@/components/BackofficeHeader";
import { agregarTorneo, type Torneo } from "@/data/torneos";
import {
  MAX_LONGITUD_ALIAS,
  MAX_LONGITUD_CIUDAD,
  MAX_LONGITUD_COSTO,
  MAX_LONGITUD_DIRECCION,
  MAX_LONGITUD_NOMBRE_TORNEO,
  sanitizarTexto,
} from "@/lib/validaciones";

type Visibilidad = "publico" | "privado";

export default function NuevoTorneoPage() {
  const router = useRouter();

  const [nombre, setNombre] = useState("");
  const [deporte, setDeporte] = useState("Fútbol");
  const [visibilidad, setVisibilidad] = useState<Visibilidad>("publico");
  const [puntuacion, setPuntuacion] = useState("Clásica");
  const [cierre, setCierre] = useState("30 min antes del arranque");
  const [premios, setPremios] = useState("Solo al primero");
  const [costoInscripcion, setCostoInscripcion] = useState("");
  const [aliasTransferencia, setAliasTransferencia] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [direccion, setDireccion] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // Sanitización exhaustiva de campos de texto
    const nombreLimpio = sanitizarTexto(nombre, MAX_LONGITUD_NOMBRE_TORNEO);
    const ciudadLimpia = sanitizarTexto(ciudad, MAX_LONGITUD_CIUDAD);
    const direccionLimpia = sanitizarTexto(direccion, MAX_LONGITUD_DIRECCION);
    const costoLimpio = sanitizarTexto(costoInscripcion, MAX_LONGITUD_COSTO);
    const aliasLimpio = sanitizarTexto(aliasTransferencia, MAX_LONGITUD_ALIAS);

    if (!nombreLimpio) {
      setError("El nombre del torneo es obligatorio.");
      return;
    }

    if (nombreLimpio.length > MAX_LONGITUD_NOMBRE_TORNEO) {
      setError(`El nombre no puede superar los ${MAX_LONGITUD_NOMBRE_TORNEO} caracteres.`);
      return;
    }

    // Convertir opción de premios a cantidadGanadores (1, 2 o 3)
    let cantidadGanadores: 1 | 2 | 3 = 1;
    if (premios === "Primero y segundo") {
      cantidadGanadores = 2;
    } else if (premios === "Primero, segundo y tercero") {
      cantidadGanadores = 3;
    }

    // Generar un ID descriptivo y único a partir del nombre
    const baseSlug = nombreLimpio
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const id = `${baseSlug || "torneo"}-${Date.now().toString().slice(-4)}`;

    const nuevoTorneo: Torneo = {
      id,
      nombre: nombreLimpio,
      deporte,
      estado: "Próximo",
      jugadores: 0,
      pozo: "-",
      publico: visibilidad === "publico",
      costoInscripcion: costoLimpio || undefined,
      aliasTransferencia: aliasLimpio || undefined,
      ciudad: ciudadLimpia || undefined,
      direccion: direccionLimpia || undefined,
      cantidadGanadores,
      partidosPendientes: [],
      equipos: [],
    };

    agregarTorneo(nuevoTorneo);
    router.push("/backoffice/torneos?creado=1");
  }

  return (
    <div className="bo-page">
      <BackofficeHeader />

      <main className="bo-content wrap">
        <p className="bo-breadcrumb">
          <Link href="/backoffice/torneos">Torneos</Link> / <strong>Nuevo torneo</strong>
        </p>

        {error && (
          <div className="login-error" role="alert" style={{ marginBottom: "1.5rem" }}>
            {error}
          </div>
        )}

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
                value={deporte}
                onChange={(e) => setDeporte(e.target.value)}
              >
                <option>Fútbol</option>
                <option>Básquet</option>
                <option>Tenis</option>
                <option>Pádel</option>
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
                value={puntuacion}
                onChange={(e) => setPuntuacion(e.target.value)}
              >
                <option>Clásica</option>
                <option>Exacta (bonus por marcador justo)</option>
                <option>Por fase (grupos + eliminación)</option>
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

            <div className="bo-field">
              <label htmlFor="t-costo">Valor de la inscripción</label>
              <input
                id="t-costo"
                className="bo-input"
                type="text"
                value={costoInscripcion}
                onChange={(e) => setCostoInscripcion(e.target.value.slice(0, MAX_LONGITUD_COSTO))}
                maxLength={MAX_LONGITUD_COSTO}
                placeholder="Ej: $5.000 o Gratis"
              />
              <p className="bo-field-hint">
                Monto que debe abonar cada jugador para participar del torneo (máx. {MAX_LONGITUD_COSTO}).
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
          </div>

          <div className="bo-form-actions">
            <button type="submit" className="btn btn-dark btn-block">
              Crear torneo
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