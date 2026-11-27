# Sprody 

## Feedback al usuario

Todo el feedback pasa por `src/components/feedback/FeedbackProvider.tsx`, que ya está montado en el layout. ESLint bloquea `alert`, `confirm` y `prompt`.

| Situación | Qué usar |
|---|---|
| Resultado de una acción que ya terminó (guardado, error al guardar algo fuera de un modal) | `const toast = useToast();` y `toast.exito(...)`, `toast.error(mensajeDeError(err))` o `toast.info(...)` |
| Error mientras un modal o formulario sigue abierto | `const [error, setError] = useErrorModal(itemAbierto);` y `<MensajeError mensaje={error} />` dentro del modal |
| Confirmar algo destructivo | `const confirmar = useConfirm();` y `if (!(await confirmar({ titulo, mensaje, peligroso: true }))) return;` |

- `useErrorModal` limpia el error cada vez que cambia lo que está abierto, así no queda un error viejo al volver a abrir el modal.
- `mensajeDeError(err, porDefecto)` convierte cualquier `catch` en un texto para mostrar.
- **Error al cargar una pantalla o tabla:** clase `bo-load-error` con `role="alert"`. En una tabla, el `role` va en un `<span>` dentro de la celda.
- **Estado que queda a la vista** (por ejemplo "solicitud pendiente"): `<p className="bo-info-note" role="status">`. No se suma un toast, para no avisar dos veces.
- **Error de un campo:** `<p className="bo-field-error">` y `aria-invalid` en el input. En las pantallas de login, que tienen fondo oscuro, se usa `login-field-error`.
- **Colores:** nunca escribir el hex. Usar `--error`, `--error-fuerte`, `--error-claro` (sobre fondo oscuro), `--error-fondo` y `--exito`.
