"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { CODIGO_RECUPERACION_MOCK } from "@/data/recuperacion-mock";
import { LONGITUD_CODIGO_RECUPERACION, MAX_INTENTOS_CODIGO, limpiarCodigo } from "@/lib/validaciones";

// Pantalla intermedia: el usuario ingresa el código que le llegó por mail.
// Si es correcto pasa a elegir la contraseña nueva.
export default function VerificarCodigoForm() {
  const router = useRouter();
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [intentos, setIntentos] = useState(0);

  const bloqueado = intentos >= MAX_INTENTOS_CODIGO;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (bloqueado) return;

    if (codigo.length !== LONGITUD_CODIGO_RECUPERACION) {
      setError(`Ingresá el código de ${LONGITUD_CODIGO_RECUPERACION} dígitos.`);
      return;
    }

    // TODO: conectar con el backend: enviar el código por HTTPS. El servidor lo
    // compara contra el guardado (hasheado), controla que no haya vencido ni se
    // haya usado, limita los intentos y, si es válido, devuelve el token para
    // cambiar la contraseña.
    if (codigo !== CODIGO_RECUPERACION_MOCK) {
      const nuevos = intentos + 1;
      setIntentos(nuevos);
      setError(
        nuevos >= MAX_INTENTOS_CODIGO
          ? "Superaste el máximo de intentos. Pedí un código nuevo."
          : "El código es incorrecto o venció."
      );
      return;
    }

    setError("");
    router.push(`/restablecer-contrasena?token=${encodeURIComponent(codigo)}`);
  }

  return (
    <AuthShell titulo="Ingresá el código">
      <p className="login-help">
        Si el correo está registrado, te enviamos un código de {LONGITUD_CODIGO_RECUPERACION} dígitos.
        Ingresalo acá para cambiar tu contraseña. Revisá también la carpeta de spam.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        {error && <p className="login-error">{error}</p>}

        <div className="login-field">
          <label htmlFor="codigo">Código de verificación</label>
          <input
            id="codigo"
            className="login-input login-input-codigo"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={LONGITUD_CODIGO_RECUPERACION}
            placeholder="000000"
            value={codigo}
            onChange={(e) => setCodigo(limpiarCodigo(e.target.value))}
            disabled={bloqueado}
            aria-invalid={!!error}
          />
        </div>

        <button type="submit" className="btn btn-lime btn-block" disabled={bloqueado}>
          Verificar código
        </button>
      </form>

      <Link className="login-guest" href="/recuperar-contrasena">
        {bloqueado ? "Pedir un código nuevo" : "¿No te llegó? Pedirlo de nuevo"}
      </Link>
    </AuthShell>
  );
}