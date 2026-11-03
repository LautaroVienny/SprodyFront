"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { LONGITUD_MAXIMA_EMAIL, emailValido } from "@/lib/validaciones";

// Pantalla 1: el usuario ingresa su email y le "enviamos" un código de verificación.
export default function RecuperarContrasenaForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const limpio = email.trim().toLowerCase();

    if (!limpio) {
      setError("Ingresá tu correo electrónico.");
      return;
    }
    if (!emailValido(limpio)) {
      setError("Ingresá un correo electrónico válido.");
      return;
    }

    setError("");
    // TODO: conectar con el backend: generar un código de un solo uso con
    // vencimiento, guardarlo (hasheado) y enviarlo por mail. Por seguridad,
    // la respuesta es siempre la misma exista o no el email, así no se puede
    // averiguar qué mails están registrados.
    router.push("/verificar-codigo");
  }

  return (
    <AuthShell titulo="Recuperar contraseña">
      <p className="login-help">
        Ingresá el correo con el que te registraste y te enviamos un código para crear una contraseña nueva.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        {error && <p className="login-error">{error}</p>}

        <div className="login-field">
          <label htmlFor="rec-email">Correo electrónico</label>
          <input
            id="rec-email"
            className="login-input"
            type="email"
            autoComplete="email"
            maxLength={LONGITUD_MAXIMA_EMAIL}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!error}
          />
        </div>

        <button type="submit" className="btn btn-lime btn-block">
          Enviar código
        </button>
      </form>

      <Link className="login-guest" href="/login">
        Volver a iniciar sesión
      </Link>
    </AuthShell>
  );
}