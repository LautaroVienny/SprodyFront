"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import PasswordField from "@/components/PasswordField";
import { errorPasswordNueva } from "@/lib/validaciones";

type Errores = { password?: string; password2?: string };

// Pantalla 2: se llega desde el link del mail (/restablecer-contrasena?token=...)
// y se elige la contraseña nueva.
export default function RestablecerContrasenaForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [errores, setErrores] = useState<Errores>({});
  const [listo, setListo] = useState(false);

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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const nuevos: Errores = {};
    const errorPass = errorPasswordNueva(password);
    if (errorPass) nuevos.password = errorPass;
    if (!password2) nuevos.password2 = "Es obligatorio";
    else if (!errorPass && password !== password2) nuevos.password2 = "Las contraseñas no coinciden";

    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    // TODO: conectar con el backend: enviar { token, password } por HTTPS. El
    // servidor valida que el token exista, no esté usado ni vencido, guarda la
    // contraseña HASHEADA e invalida el token. Si el token venció, mostrar el
    // mismo aviso de "Link no válido".
    setListo(true);
  }

  return (
    <AuthShell titulo="Nueva contraseña">
      <p className="login-help">Elegí una contraseña nueva para tu cuenta.</p>

      <form onSubmit={handleSubmit} noValidate>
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

        <button type="submit" className="btn btn-lime btn-block" style={{ marginTop: ".25rem" }}>
          Cambiar contraseña
        </button>
      </form>
    </AuthShell>
  );
}