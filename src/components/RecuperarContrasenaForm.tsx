"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { LONGITUD_MAXIMA_EMAIL, emailValido } from "@/lib/validaciones";
import { apiForgotPassword } from "@/lib/api";

// Pantalla 1: el usuario ingresa su email y le "enviamos" un código de verificación.
export default function RecuperarContrasenaForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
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
    setLoading(true);

    try {
      await apiForgotPassword({ email: limpio });
      setEnviado(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Hubo un error al procesar tu solicitud.");
    } finally {
      setLoading(false);
    }
  }

  if (enviado) {
    return (
      <AuthShell titulo="Revisá tu correo">
        <p className="login-help">
          Si el correo está registrado en Sprody, te enviamos las instrucciones con un enlace para restablecer tu contraseña.
        </p>
        <Link className="btn btn-lime btn-block" href="/login">
          Volver al inicio de sesión
        </Link>
      </AuthShell>
    );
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

        <button type="submit" className="btn btn-lime btn-block" disabled={loading}>
          {loading ? "Enviando..." : "Enviar instrucciones"}
        </button>
      </form>

      <Link className="login-guest" href="/login">
        Volver a iniciar sesión
      </Link>
    </AuthShell>
  );
}