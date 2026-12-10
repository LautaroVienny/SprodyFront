"use client";

import { useId, useState, useEffect } from "react"; 
import Link from "next/link";
import { useRouter } from "next/navigation";
import { guardarSesion, rutaInicial, sesionDesdeUsuario } from "@/lib/sesion";

import { 
  apiLogin, 
  apiRegister, 
  fetchPaises, 
  fetchProvincias, 
  fetchCiudades 
} from "@/lib/api";
import { GeoItem } from "@/lib/types/auth";

type Tab = "login" | "register";

function PitchLines() {
  return (
    <svg
      className="pitch-lines"
      viewBox="0 0 1200 700"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {/* cancha */}
      <rect x="40" y="40" width="1120" height="620" rx="4" />
      <line x1="600" y1="40" x2="600" y2="660" />
      <circle cx="600" cy="350" r="70" />
      <circle cx="600" cy="350" r="3" />

      {/* arco izquierdo */}
      <rect x="40" y="195" width="170" height="310" />
      <rect x="40" y="270" width="60" height="160" />
      <path d="M210 270a140 140 0 010 160" />

      {/* arco derecho */}
      <rect x="990" y="195" width="170" height="310" />
      <rect x="1100" y="270" width="60" height="160" />
      <path d="M990 270a140 140 0 000 160" />
    </svg>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 5.2A10.6 10.6 0 0112 5c6.4 0 10 7 10 7a16.5 16.5 0 01-3.6 4.6M6.6 6.6C4 8.3 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.2 3.3-.6" />
      <path d="M9.9 9.9a3 3 0 004.2 4.2" />
    </svg>
  );
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="login-field">
      <label htmlFor={id}>{label}</label>
      <div className="login-input-wrap">
        <input
          id={id}
          className="login-input"
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
        />
        <button
          type="button"
          className="login-eye"
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          <EyeIcon open={visible} />
        </button>
      </div>
      {error && <p className="login-field-error">{error}</p>}
    </div>
  );
}

type RegisterErrors = Partial<
  Record<
    | "nombre"
    | "apellido"
    | "email"
    | "pais"
    | "provincia"
    | "ciudad"
    | "fechaNacimiento"
    | "password"
    | "password2",
    string
  >
>;

export default function LoginForm() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("login");
  const loginTabId = useId();
  const registerTabId = useId();

  // Iniciar sesión
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");

  // Registrarme
    // Registrarme
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [email, setEmail] = useState("");
  const [pais, setPais] = useState("");
  const [provincia, setProvincia] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [fechaNacimiento, setFechaNacimiento] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [regErrors, setRegErrors] = useState<RegisterErrors>({});

  
  const [listaPaises, setListaPaises] = useState<GeoItem[]>([]);
  const [listaProvincias, setListaProvincias] = useState<GeoItem[]>([]);
  const [listaCiudades, setListaCiudades] = useState<GeoItem[]>([]);
  const [loading, setLoading] = useState(false);

  // 👇 1. Cargar la lista de países cuando se abre la página y asegurar storage limpio:
  useEffect(() => {
    try {
      // Limpiar claves huérfanas de pruebas anteriores
      const clavesABorrar: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith("torneo_")) {
          clavesABorrar.push(k);
        }
      }
      clavesABorrar.forEach((k) => window.localStorage.removeItem(k));
    } catch {}

    fetchPaises()
      .then((data) => setListaPaises(data))
      .catch((err) => console.error("Error al cargar países:", err));
  }, []);

  // 👇 2. Cargar provincias cuando el usuario elige un país:
  useEffect(() => {
    if (!pais) {
      setListaProvincias([]);
      return;
    }
    fetchProvincias(Number(pais))
      .then((data) => setListaProvincias(data))
      .catch((err) => console.error("Error al cargar provincias:", err));
  }, [pais]);

  // 👇 3. Cargar ciudades cuando el usuario elige una provincia:
  useEffect(() => {
    if (!pais || !provincia) {
      setListaCiudades([]);
      return;
    }
    fetchCiudades(Number(pais), Number(provincia))
      .then((data) => setListaCiudades(data))
      .catch((err) => console.error("Error al cargar ciudades:", err));
  }, [pais, provincia]);

    async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!loginUser.trim() || !loginPass) {
      setLoginError("Completá tu email y tu contraseña.");
      return;
    }
    setLoginError("");
    setLoading(true);

    try {
      // 1. Llamamos a la API real
      const res = await apiLogin({ email: loginUser, contrasena: loginPass });

      // 2. Obtenemos el rol del usuario (ej: 'JUGADOR', 'ADMIN' o 'SUPERVISOR')
      const sesion = sesionDesdeUsuario(res.user);
      const rol = sesion.rol;

      // 3. Guardamos la sesión (compartida con las demás pestañas)
      guardarSesion(sesion);

      // 4. Redirigimos a la pantalla del rol correspondiente
      router.push(rutaInicial(rol));
    } catch (err: unknown) {
      setLoginError(err instanceof Error ? err.message : "Usuario o contraseña incorrectos.");
    } finally {
      setLoading(false);
    }
  }

    async function handleRegister(e: React.FormEvent) {
    e.preventDefault();

    const errors: RegisterErrors = {};
    if (!nombre.trim()) errors.nombre = "Es obligatorio";
    if (!apellido.trim()) errors.apellido = "Es obligatorio";
    if (!email.trim()) errors.email = "Es obligatorio";
    if (!pais) errors.pais = "Es obligatorio";
    if (!provincia) errors.provincia = "Es obligatorio";
    if (!ciudad) errors.ciudad = "Es obligatorio";
    if (!fechaNacimiento) errors.fechaNacimiento = "Es obligatorio";
    if (!password) errors.password = "Es obligatorio";
    else if (password.length < 8) errors.password = "Mínimo 8 caracteres";
    else if (password !== password2) errors.password2 = "Las contraseñas no coinciden";

    setRegErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);

    try {
      // 1. Llamamos a la API real enviando los IDs numéricos
      const res = await apiRegister({
        nombre,
        apellido,
        email,
        paisId: Number(pais),
        provinciaId: Number(provincia),
        ciudadId: Number(ciudad),
        fechaNacimiento,
        contrasena: password,
        confirmarContrasena: password2,
      });

      // 2. Al registrarse, el backend ya lo autentica e inicia sesión
      guardarSesion(sesionDesdeUsuario(res.user));

      // 3. Redirigimos a la pantalla de torneos del jugador
      router.push("/jugador");
    } catch (err: unknown) {
      // Si el email ya está en uso u otro error del backend
      setRegErrors({ email: err instanceof Error ? err.message : "Error al registrarse" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PitchLines />
      <div className="login-stack">
        <div className="login-logo-plate">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/logo-sprody.svg" alt="Sprody" />
          <span>TU PRODE DEPORTIVO</span>
        </div>

        <div className="login-card">
          <div className="login-tabs" role="tablist" aria-label="Acceso a Sprody">
            <button
              type="button"
              role="tab"
              id={loginTabId}
              aria-selected={tab === "login"}
              aria-controls="panel-login"
              onClick={() => setTab("login")}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              id={registerTabId}
              aria-selected={tab === "register"}
              aria-controls="panel-register"
              onClick={() => setTab("register")}
            >
              Registrarme
            </button>
          </div>

          <div className="login-panels">
            {tab === "login" ? (
              <form
                id="panel-login"
                role="tabpanel"
                aria-labelledby={loginTabId}
                onSubmit={handleLogin}
                noValidate
              >
                {loginError && <p className="login-error">{loginError}</p>}

                <div className="login-field">
                  <label htmlFor="login-user">Email</label>
                  <input
                    id="login-user"
                    className="login-input"
                    type="text"
                    autoComplete="username"
                    value={loginUser}
                    onChange={(e) => setLoginUser(e.target.value)}
                  />
                </div>

                <PasswordField
                  id="login-pass"
                  label="Contraseña"
                  value={loginPass}
                  onChange={setLoginPass}
                  autoComplete="current-password"
                />

                <a className="login-forgot" href="/recuperar-contrasena">
                  ¿Olvidaste tu contraseña?
                </a>

                <button type="submit" className="btn btn-lime btn-block" disabled={loading}>
                  {loading ? "Ingresando..." : "Ingresar"}
                </button>
              </form>
            ) : (
              <form
                id="panel-register"
                role="tabpanel"
                aria-labelledby={registerTabId}
                onSubmit={handleRegister}
                noValidate
              >
                <div className="login-row">
                  <div className="login-field">
                    <label htmlFor="reg-nombre">Nombre</label>
                    <input
                      id="reg-nombre"
                      className="login-input"
                      type="text"
                      autoComplete="given-name"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      aria-invalid={!!regErrors.nombre}
                    />
                    {regErrors.nombre && <p className="login-field-error">{regErrors.nombre}</p>}
                  </div>
                  <div className="login-field">
                    <label htmlFor="reg-apellido">Apellido</label>
                    <input
                      id="reg-apellido"
                      className="login-input"
                      type="text"
                      autoComplete="family-name"
                      value={apellido}
                      onChange={(e) => setApellido(e.target.value)}
                      aria-invalid={!!regErrors.apellido}
                    />
                    {regErrors.apellido && <p className="login-field-error">{regErrors.apellido}</p>}
                  </div>
                </div>

                <div className="login-field">
                  <label htmlFor="reg-email">Correo electrónico</label>
                  <input
                    id="reg-email"
                    className="login-input"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={!!regErrors.email}
                  />
                  {regErrors.email && <p className="login-field-error">{regErrors.email}</p>}
                </div>

                <div className="login-field">
                  <label htmlFor="reg-pais">País de nacimiento</label>
                  <select
                    id="reg-pais"
                    className="login-input"
                    value={pais}
                    onChange={(e) => {
                      setPais(e.target.value);
                      setProvincia("");
                      setCiudad("");
                    }}
                    aria-invalid={!!regErrors.pais}
                  >
                    <option value="">Seleccioná un país</option>
                    {listaPaises.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                      </option>
                    ))}
                  </select>
                  {regErrors.pais && <p className="login-field-error">{regErrors.pais}</p>}
                </div>

                <div className="login-row">
                  <div className="login-field">
                    <label htmlFor="reg-provincia">Provincia</label>
                    <select
                      id="reg-provincia"
                      className="login-input"
                      value={provincia}
                      onChange={(e) => {
                        setProvincia(e.target.value);
                        setCiudad("");
                      }}
                      disabled={!pais}
                      aria-invalid={!!regErrors.provincia}
                    >
                      <option value="">{pais ? "Seleccioná una provincia" : "Elegí un país primero"}</option>
                      {listaProvincias.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre}
                        </option>
                      ))}
                  </select>
                    {regErrors.provincia && <p className="login-field-error">{regErrors.provincia}</p>}
                  </div>

                  <div className="login-field">
                    <label htmlFor="reg-ciudad">Ciudad</label>
                    <select
                      id="reg-ciudad"
                      className="login-input"
                      value={ciudad}
                      onChange={(e) => setCiudad(e.target.value)}
                      disabled={!provincia}
                      aria-invalid={!!regErrors.ciudad}
                    >
                      <option value="">{provincia ? "Seleccioná una ciudad" : "Elegí una provincia primero"}</option>
                      {listaCiudades.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre}
                        </option>
                      ))}
                    </select>
                    {regErrors.ciudad && <p className="login-field-error">{regErrors.ciudad}</p>}
                  </div>
                </div>

                <div className="login-field">
                  <label htmlFor="reg-fecha">Fecha de nacimiento</label>
                  <input
                    id="reg-fecha"
                    className="login-input"
                    type="date"
                    value={fechaNacimiento}
                    onChange={(e) => setFechaNacimiento(e.target.value)}
                    aria-invalid={!!regErrors.fechaNacimiento}
                  />
                  {regErrors.fechaNacimiento && (
                    <p className="login-field-error">{regErrors.fechaNacimiento}</p>
                  )}
                </div>

                <div className="login-row">
                  <PasswordField
                    id="reg-pass"
                    label="Contraseña"
                    value={password}
                    onChange={setPassword}
                    autoComplete="new-password"
                    error={regErrors.password}
                  />
                  <PasswordField
                    id="reg-pass2"
                    label="Repetir contraseña"
                    value={password2}
                    onChange={setPassword2}
                    autoComplete="new-password"
                    error={regErrors.password2}
                  />
                </div>

                <button type="submit" className="btn btn-lime btn-block" style={{ marginTop: ".25rem" }} disabled={loading}>
                  {loading ? "Creando cuenta..." : "Crear cuenta"}
                </button>
              </form>
            )}
          </div>

          <Link className="login-guest" href="/invitado/torneos">
            Ver torneos públicos sin registrarme
          </Link>
        </div>
      </div>
    </>
  );
}