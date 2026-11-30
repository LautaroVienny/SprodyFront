"use client";

import { useEffect, useMemo, useState } from "react"; 
import JugadorHeader from "@/components/JugadorHeader";
import { useAccesoJugador } from "@/lib/jugador-auth";
import { 
  apiGetMe, 
  apiChangePassword, 
  apiUpdateProfile,
  fetchPaises,
  fetchProvincias,
  fetchCiudades,
  apiListarTorneos,
  apiListarMisPronosticos
} from "@/lib/api"; 
import { UsuarioResponse, GeoItem } from "@/lib/types/auth"; 
import { CloseIcon, EditIcon } from "@/components/BackofficeIcons"; 
import { sanitizarTexto } from "@/lib/validaciones"; 
import { MensajeError, useToast } from "@/components/feedback/FeedbackProvider";
import Paginacion from "@/components/Paginacion";

interface AciertoItem {
  id: string;
  torneoNombre: string;
  localNombre: string;
  visitanteNombre: string;
  resultadoReal: string;
  miPronostico: string;
  puntos: number;
}

export default function MiPerfilPage() {
  const acceso = useAccesoJugador();

  // Estado para el usuario real traído del backend
  const [usuario, setUsuario] = useState<UsuarioResponse | null>(null);

  // Estadísticas reales del jugador
  const [cantTorneosInscriptos, setCantTorneosInscriptos] = useState<number>(0);
  const [puntosTotales, setPuntosTotales] = useState<number>(0);
  const [aciertosLista, setAciertosLista] = useState<AciertoItem[]>([]);
  const [efectividad, setEfectividad] = useState<number>(0);
  const [cargandoEstadisticas, setCargandoEstadisticas] = useState(true);

  // Paginación de apuestas ganadas (10 por página)
  const [paginaApuestas, setPaginaApuestas] = useState(1);
  const APUESTAS_POR_PAGINA = 10;

  const totalPaginasApuestas = Math.ceil(aciertosLista.length / APUESTAS_POR_PAGINA) || 1;
  const aciertosPaginados = useMemo(() => {
    const inicio = (paginaApuestas - 1) * APUESTAS_POR_PAGINA;
    return aciertosLista.slice(inicio, inicio + APUESTAS_POR_PAGINA);
  }, [aciertosLista, paginaApuestas]);

  // Estados de Modales y Formularios
  const [modalEditarAbierto, setModalEditarAbierto] = useState(false);
  const [modalPasswordAbierto, setModalPasswordAbierto] = useState(false);
  const toast = useToast();
  const [errorModal, setErrorModal] = useState("");
  const [guardando, setGuardando] = useState(false);

  // Campos para editar perfil
  const [formNombre, setFormNombre] = useState("");
  const [formApellido, setFormApellido] = useState("");
  const [paises, setPaises] = useState<GeoItem[]>([]);
  const [provincias, setProvincias] = useState<GeoItem[]>([]);
  const [ciudades, setCiudades] = useState<GeoItem[]>([]);
  const [paisId, setPaisId] = useState<number | "">("");
  const [provinciaId, setProvinciaId] = useState<number | "">("");
  const [ciudadId, setCiudadId] = useState<number | "">("");

  // Campos para cambiar contraseña
  const [passActual, setPassActual] = useState("");
  const [passNueva, setPassNueva] = useState("");
  const [passConfirmar, setPassConfirmar] = useState("");

  // Visibilidad de contraseñas
  const [verActual, setVerActual] = useState(false);
  const [verNueva, setVerNueva] = useState(false);
  const [verConfirmar, setVerConfirmar] = useState(false);

  const cargarPerfil = () => {
    apiGetMe()
      .then((data) => {
        setUsuario(data);
        setFormNombre(data.nombre || "");
        setFormApellido(data.apellido || "");
        if (data.paisId) setPaisId(data.paisId);
        if (data.provinciaId) setProvinciaId(data.provinciaId);
        if (data.ciudadId) setCiudadId(data.ciudadId);
      })
      .catch((err) => console.error("Error al cargar perfil:", err));
  };

  useEffect(() => {
    cargarPerfil();
    fetchPaises().then(setPaises).catch(() => {});

    // Cargar estadísticas y pronósticos reales del backend
    setCargandoEstadisticas(true);
    apiListarTorneos({ soloMisTorneos: true, limit: 50 })
      .then(async (resTorneos) => {
        const torneosMios = resTorneos.data || [];
        setCantTorneosInscriptos(torneosMios.length);

        if (torneosMios.length === 0) {
          setPuntosTotales(0);
          setAciertosLista([]);
          setEfectividad(0);
          setCargandoEstadisticas(false);
          return;
        }

        // Para cada torneo, buscamos los pronósticos del usuario
        let sumaPuntos = 0;
        let cantEvaluados = 0;
        const aciertosTemp: AciertoItem[] = [];

        await Promise.all(
          torneosMios.map(async (t) => {
            try {
              const resPron = await apiListarMisPronosticos(t.id);
              if (resPron?.items) {
                for (const row of resPron.items) {
                  const pts = row.pronostico?.puntosObtenidos;
                  if (typeof pts === "number") {
                    cantEvaluados++;
                    sumaPuntos += pts;
                    if (pts > 0 && row.pronostico) {
                      aciertosTemp.push({
                        id: row.partido.id,
                        torneoNombre: t.nombre,
                        localNombre: row.partido.local?.nombre || "Local",
                        visitanteNombre: row.partido.visitante?.nombre || "Visitante",
                        resultadoReal: `${row.partido.marcadorLocal ?? "-"} - ${row.partido.marcadorVisitante ?? "-"}`,
                        miPronostico: `${row.pronostico.marcadorLocal} - ${row.pronostico.marcadorVisitante}`,
                        puntos: pts,
                      });
                    }
                  }
                }
              }
            } catch (e) {
              console.error(`Error al traer pronósticos del torneo ${t.id}:`, e);
            }
          })
        );

        setPuntosTotales(sumaPuntos);
        setAciertosLista(aciertosTemp);
        setEfectividad(cantEvaluados > 0 ? Math.round((aciertosTemp.length / cantEvaluados) * 100) : 0);
      })
      .catch((err) => {
        console.error("Error al cargar torneos del jugador para estadísticas:", err);
      })
      .finally(() => {
        setCargandoEstadisticas(false);
      });
  }, []);

  useEffect(() => {
    if (paisId) {
      fetchProvincias(Number(paisId)).then(setProvincias).catch(() => {});
    } else {
      setProvincias([]);
      setCiudades([]);
    }
  }, [paisId]);

  useEffect(() => {
    if (paisId && provinciaId) {
      fetchCiudades(Number(paisId), Number(provinciaId)).then(setCiudades).catch(() => {});
    } else {
      setCiudades([]);
    }
  }, [paisId, provinciaId]);

  // Toast temporizador

  async function handleGuardarPerfil(e: React.FormEvent) {
    e.preventDefault();
    if (!usuario) return;
    setErrorModal("");

    const nombreLimpio = sanitizarTexto(formNombre, 120);
    const apellidoLimpio = sanitizarTexto(formApellido, 120);

    if (!nombreLimpio) {
      setErrorModal("El nombre es obligatorio");
      return;
    }
    if (!apellidoLimpio) {
      setErrorModal("El apellido es obligatorio");
      return;
    }

    setGuardando(true);
    try {
      await apiUpdateProfile(usuario.id, {
        nombre: nombreLimpio,
        apellido: apellidoLimpio,
        ...(paisId && provinciaId && ciudadId
          ? { paisId: Number(paisId), provinciaId: Number(provinciaId), ciudadId: Number(ciudadId) }
          : {}),
      });
      toast.exito("Perfil actualizado con éxito");
      setModalEditarAbierto(false);
      cargarPerfil();
    } catch (err: any) {
      setErrorModal(err.message || "Error al actualizar perfil");
    } finally {
      setGuardando(false);
    }
  }

  async function handleCambiarPassword(e: React.FormEvent) {
    e.preventDefault();
    setErrorModal("");

    if (!passActual) {
      setErrorModal("Debes ingresar tu contraseña actual");
      return;
    }

    if (passNueva !== passConfirmar) {
      setErrorModal("Las nuevas contraseñas no coinciden");
      return;
    }

    if (passNueva.length < 8) {
      setErrorModal("La nueva contraseña debe tener al menos 8 caracteres");
      return;
    }

    const hasLetter = /[A-Za-zÁÉÍÓÚÜáéíóúüÑñ]/.test(passNueva);
    const hasDigit = /\d/.test(passNueva);
    if (!hasLetter || !hasDigit) {
      setErrorModal("La nueva contraseña debe tener al menos una letra y un número");
      return;
    }

    if (passActual === passNueva) {
      setErrorModal("La nueva contraseña debe ser distinta de la actual");
      return;
    }

    setGuardando(true);
    try {
      await apiChangePassword({
        contrasenaActual: passActual,
        contrasenaNueva: passNueva,
      });
      toast.exito("Contraseña modificada correctamente");
      setModalPasswordAbierto(false);
      setPassActual("");
      setPassNueva("");
      setPassConfirmar("");
    } catch (err: any) {
      setErrorModal(err.message || "Error al cambiar la contraseña");
    } finally {
      setGuardando(false);
    }
  }

  if (acceso.estado !== "ok") return null;

  return (
    <div className="bo-page">
      <JugadorHeader />

      <main className="bo-content wrap">
        <div className="jg-perfil-head" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
            <span className="jg-avatar" aria-hidden="true">
              {usuario?.nombre?.[0] || "J"}
              {usuario?.apellido?.[0] || ""}
            </span>
            <div>
              <h1>¡Hola, {usuario?.nombre || "Jugador"}!</h1>
              <p className="bo-muted" style={{ margin: 0 }}>
                {usuario?.nombre} {usuario?.apellido || ""} · {usuario?.email || ""}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: ".6rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-outline-dark btn-sm"
              onClick={() => {
                setErrorModal("");
                setModalEditarAbierto(true);
              }}
              style={{ display: "inline-flex", alignItems: "center", gap: ".35rem", padding: ".4rem .85rem", fontSize: ".82rem" }}
            >
              <EditIcon />
              Editar perfil
            </button>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={() => {
                setErrorModal("");
                setPassActual("");
                setPassNueva("");
                setPassConfirmar("");
                setVerActual(false);
                setVerNueva(false);
                setVerConfirmar(false);
                setModalPasswordAbierto(true);
              }}
              style={{ padding: ".4rem .85rem", fontSize: ".82rem" }}
            >
              Cambiar contraseña
            </button>
          </div>
        </div>

        <div className="bo-kpi-row">
          <div className="bo-kpi">
            <span className="bo-kpi-number">{cargandoEstadisticas ? "..." : cantTorneosInscriptos}</span>
            <span className="bo-kpi-label">Torneos inscriptos</span>
          </div>
          <div className="bo-kpi">
            <span className="bo-kpi-number">{cargandoEstadisticas ? "..." : puntosTotales}</span>
            <span className="bo-kpi-label">Puntos totales</span>
          </div>
          <div className="bo-kpi">
            <span className="bo-kpi-number">{cargandoEstadisticas ? "..." : aciertosLista.length}</span>
            <span className="bo-kpi-label">Aciertos</span>
          </div>
          <div className="bo-kpi">
            <span className="bo-kpi-number">{cargandoEstadisticas ? "..." : `${efectividad}%`}</span>
            <span className="bo-kpi-label">Efectividad</span>
          </div>
        </div>

        <section className="bo-card">
          <h2>Apuestas ganadas</h2>
          <div className="bo-table-wrap">
            <table className="bo-table">
              <thead>
                <tr>
                  <th>Torneo</th>
                  <th>Partido</th>
                  <th>Resultado</th>
                  <th>Tu pronóstico</th>
                  <th>Puntos</th>
                </tr>
              </thead>
              <tbody>
                {cargandoEstadisticas ? (
                  <tr>
                    <td colSpan={5} className="bo-table-empty">
                      Cargando estadísticas...
                    </td>
                  </tr>
                ) : (
                  aciertosPaginados.map((e) => (
                    <tr key={e.id}>
                      <td>{e.torneoNombre}</td>
                      <td>
                        {e.localNombre} vs {e.visitanteNombre}
                      </td>
                      <td>{e.resultadoReal}</td>
                      <td>{e.miPronostico}</td>
                      <td>
                        <span className="bo-pill bo-pill-lima">+{e.puntos}</span>
                      </td>
                    </tr>
                  ))
                )}
                {!cargandoEstadisticas && aciertosLista.length === 0 && (
                  <tr>
                    <td colSpan={5} className="bo-table-empty">
                      Todavía no acertaste ningún pronóstico. ¡Ya va a llegar!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {!cargandoEstadisticas && aciertosLista.length > APUESTAS_POR_PAGINA && (
            <div style={{ marginTop: "1rem" }}>
              <Paginacion
                paginaActual={paginaApuestas}
                totalPaginas={totalPaginasApuestas}
                totalElementos={aciertosLista.length}
                porPagina={APUESTAS_POR_PAGINA}
                onCambiarPagina={(pag) => setPaginaApuestas(pag)}
              />
            </div>
          )}
        </section>
      </main>

      {/* Modal Editar Perfil */}
      {modalEditarAbierto && (
        <div className="modal-overlay" onClick={() => setModalEditarAbierto(false)}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label="Editar perfil"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 520 }}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setModalEditarAbierto(false)}
            >
              <CloseIcon />
            </button>

            <h3>Editar perfil</h3>

            <MensajeError mensaje={errorModal} />

            <form onSubmit={handleGuardarPerfil}>
              <div className="bo-field" style={{ marginBottom: "1rem" }}>
                <label htmlFor="edit-nombre">Nombre</label>
                <input
                  id="edit-nombre"
                  className="bo-input"
                  type="text"
                  value={formNombre}
                  onChange={(e) => setFormNombre(e.target.value)}
                  required
                />
              </div>

              <div className="bo-field" style={{ marginBottom: "1rem" }}>
                <label htmlFor="edit-apellido">Apellido</label>
                <input
                  id="edit-apellido"
                  className="bo-input"
                  type="text"
                  value={formApellido}
                  onChange={(e) => setFormApellido(e.target.value)}
                  required
                />
              </div>

              <div className="bo-field" style={{ marginBottom: "1rem" }}>
                <label htmlFor="edit-pais">País</label>
                <select
                  id="edit-pais"
                  className="bo-input"
                  value={paisId}
                  onChange={(e) => {
                    setPaisId(e.target.value ? Number(e.target.value) : "");
                    setProvinciaId("");
                    setCiudadId("");
                  }}
                >
                  <option value="">Seleccionar país</option>
                  {paises.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {provincias.length > 0 && (
                <div className="bo-field" style={{ marginBottom: "1rem" }}>
                  <label htmlFor="edit-provincia">Provincia</label>
                  <select
                    id="edit-provincia"
                    className="bo-input"
                    value={provinciaId}
                    onChange={(e) => {
                      setProvinciaId(e.target.value ? Number(e.target.value) : "");
                      setCiudadId("");
                    }}
                  >
                    <option value="">Seleccionar provincia</option>
                    {provincias.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {ciudades.length > 0 && (
                <div className="bo-field" style={{ marginBottom: "1.25rem" }}>
                  <label htmlFor="edit-ciudad">Ciudad</label>
                  <select
                    id="edit-ciudad"
                    className="bo-input"
                    value={ciudadId}
                    onChange={(e) => setCiudadId(e.target.value ? Number(e.target.value) : "")}
                  >
                    <option value="">Seleccionar ciudad</option>
                    {ciudades.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="modal-actions" style={{ justifyContent: "center", gap: "1rem" }}>
                <button
                  type="button"
                  className="btn btn-outline-dark"
                  onClick={() => setModalEditarAbierto(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-dark" disabled={guardando}>
                  {guardando ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cambiar Contraseña */}
      {modalPasswordAbierto && (
        <div className="modal-overlay" onClick={() => setModalPasswordAbierto(false)}>
          <div
            className="modal-card modal-form"
            role="dialog"
            aria-modal="true"
            aria-label="Cambiar contraseña"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 460 }}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Cerrar"
              onClick={() => setModalPasswordAbierto(false)}
            >
              <CloseIcon />
            </button>

            <h3>Cambiar contraseña</h3>

            <MensajeError mensaje={errorModal} />

            <form onSubmit={handleCambiarPassword}>
              <div className="bo-field" style={{ marginBottom: "1rem" }}>
                <label htmlFor="pass-actual">Contraseña actual</label>
                <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <input
                    id="pass-actual"
                    className="bo-input"
                    type={verActual ? "text" : "password"}
                    value={passActual}
                    onChange={(e) => setPassActual(e.target.value)}
                    placeholder="Tu clave actual"
                    style={{ paddingRight: "2.6rem" }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setVerActual((v) => !v)}
                    aria-label={verActual ? "Ocultar contraseña" : "Ver contraseña"}
                    style={{
                      position: "absolute",
                      right: "0.65rem",
                      background: "transparent",
                      border: "none",
                      color: "var(--suave-claro)",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      padding: "0.2rem",
                    }}
                  >
                    {verActual ? (
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="bo-field" style={{ marginBottom: "1rem" }}>
                <label htmlFor="pass-nueva">Nueva contraseña</label>
                <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <input
                    id="pass-nueva"
                    className="bo-input"
                    type={verNueva ? "text" : "password"}
                    value={passNueva}
                    onChange={(e) => setPassNueva(e.target.value)}
                    placeholder="Mínimo 8 caracteres, letra y número"
                    style={{ paddingRight: "2.6rem" }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setVerNueva((v) => !v)}
                    aria-label={verNueva ? "Ocultar contraseña" : "Ver contraseña"}
                    style={{
                      position: "absolute",
                      right: "0.65rem",
                      background: "transparent",
                      border: "none",
                      color: "var(--suave-claro)",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      padding: "0.2rem",
                    }}
                  >
                    {verNueva ? (
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="bo-field" style={{ marginBottom: "1.25rem" }}>
                <label htmlFor="pass-confirmar">Repetir nueva contraseña</label>
                <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <input
                    id="pass-confirmar"
                    className="bo-input"
                    type={verConfirmar ? "text" : "password"}
                    value={passConfirmar}
                    onChange={(e) => setPassConfirmar(e.target.value)}
                    placeholder="Repetí la clave nueva"
                    style={{ paddingRight: "2.6rem" }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setVerConfirmar((v) => !v)}
                    aria-label={verConfirmar ? "Ocultar contraseña" : "Ver contraseña"}
                    style={{
                      position: "absolute",
                      right: "0.65rem",
                      background: "transparent",
                      border: "none",
                      color: "var(--suave-claro)",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      padding: "0.2rem",
                    }}
                  >
                    {verConfirmar ? (
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="modal-actions" style={{ justifyContent: "center", gap: "1rem" }}>
                <button
                  type="button"
                  className="btn btn-outline-dark"
                  onClick={() => setModalPasswordAbierto(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-dark" disabled={guardando}>
                  {guardando ? "Actualizando..." : "Actualizar contraseña"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast flotante */}
    </div>
  );
}