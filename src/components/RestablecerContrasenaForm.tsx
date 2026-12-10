"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import PasswordField from "@/components/PasswordField";
import { errorPasswordNueva } from "@/lib/validaciones";
import { apiResetPassword } from "@/lib/api";

type Errores = { password?: string; password2?: string };


export default function RestablecerContrasenaForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [errores, setErrores] = useState<Errores>({});
  const [listo, setListo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  // Sin token el link está mal armado o incompleto.
  if (!token) {
    return (
      <AuthShell titulo="Link no válido">
        <p className="login-error">El link para cambiar la contraseña no es válido o ya venció.</p>
        <Link className="btn btn-lime btn-block" href="/recuperar-contrasena">
          Pedir un link nuevo
        </Link>
      </AuthShell>
    );
  }

  if (listo) {
    return (
      <AuthShell titulo="Contraseña actualizada">
        <p className="login-success" role="status">
          Listo, ya cambiaste tu contraseña. Ahora podés ingresar con la nueva.
        </p>
        <Link className="btn btn-lime btn-block" href="/login">
          Ir a iniciar sesión
        </Link>
      </AuthShell>
    );
  }

    async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const nuevos: Errores = {};
    const errorPass = errorPasswordNueva(password);
    if (errorPass) nuevos.password = errorPass;
    if (!password2) nuevos.password2 = "Es obligatorio";
    else if (!errorPass && password !== password2) nuevos.password2 = "Las contraseñas no coinciden";

    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    setServerError("");
    setLoading(true);

    try {
      // Llamamos a la API enviando el token que vino por la URL y las dos claves
      await apiResetPassword({
        token,
        contrasena: password,
        confirmarContrasena: password2,
      });

      setListo(true);
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : "El link para cambiar la contraseña no es válido o ya venció.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell titulo="Nueva contraseña">
      <p className="login-help">Elegí una contraseña nueva para tu cuenta.</p>

      <form onSubmit={handleSubmit} noValidate>
        {serverError && <p className="login-error">{serverError}</p>}
        <PasswordField
          id="nueva-pass"
          label="Contraseña nueva"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          error={errores.password}
        />
        <PasswordField
          id="nueva-pass2"
          label="Repetir contraseña nueva"
          value={password2}
          onChange={setPassword2}
          autoComplete="new-password"
          error={errores.password2}
        />

        <button type="submit" className="btn btn-lime btn-block" style={{ marginTop: ".25rem" }} disabled={loading}>
          {loading ? "Cambiando..." : "Cambiar contraseña"}
        </button>
      </form>
    </AuthShell>
  );
}