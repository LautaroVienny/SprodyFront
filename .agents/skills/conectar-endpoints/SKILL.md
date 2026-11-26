---
name: conectar-endpoints
description: >-
  Metodología paso a paso para conectar endpoints de NestJS (backend sprody-bck) al frontend de Next.js (SprodyFront).
  Garantiza el flujo guiado exacto: inspección de DTOs, definición de tipos, función en api.ts con fetch/credentials,
  y reemplazo paso a paso indicando código actual a borrar y código nuevo a poner sin editar directamente sin confirmación.
---

# Skill: Conexión de Endpoints Backend a Frontend (Sprody)

Esta skill automatiza y estandariza el proceso de conectar cualquier endpoint del backend (`sprody-bck`) en la interfaz de usuario de Next.js (`SprodyFront`).

## 1. Reglas Fundamentales de Interacción

1. **NO editar archivos directamente** si el usuario solicita instrucciones paso a paso.
2. Presentar siempre el formato estricto:
   - **Rango o ubicación del código** (archivo y línea/contexto).
   - 🔴 **Código actual a reemplazar:** (exactamente como está en el archivo del usuario).
   - 🟢 **Código nuevo a poner:** (con tipos e imports resueltos).
3. **Validación previa del Backend:**
   - Antes de escribir código en el front, inspeccionar el controlador en `sprody-bck/src/torneos/` (o el módulo correspondiente) para verificar ruta, método HTTP (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), decoradores (`@Roles`, `@Throttle`), DTOs de request y DTOs de response en `src/torneos/dto/`.

## 2. Secuencia Estándar de Integración (Los 3 Pasos)

### Paso 1: Tipos de TypeScript (`src/lib/types/torneos.ts`)
- Definir interfaces que reflejen con precisión los DTOs de respuesta de NestJS.
- Si la respuesta es paginada, utilizar la estructura `meta: TorneoPaginationMeta` y `data: T[]`.
- Evitar tipos `any` y usar unión de literales exactas (ej. `"liga" | "eliminacion"`).

### Paso 2: Función de API (`src/lib/api.ts`)
- Utilizar `API_URL` (`const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"`).
- Incluir obligatoriamente `credentials: "include"` para el envío de cookies de sesión / JWT.
- Manejar query params con `URLSearchParams`.
- Lanzar `Error` con `data.message` si `!res.ok`.

Patrón de referencia:
```ts
export async function apiMiRecurso(
  id: string,
  params?: { page?: number; limit?: number; busqueda?: string }
): Promise<MiRecursoResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.append("page", String(params.page));
  if (params?.limit) query.append("limit", String(params.limit));
  if (params?.busqueda) query.append("busqueda", params.busqueda);

  const qs = query.toString();
  const url = `${API_URL}/torneos/${id}/mi-recurso${qs ? `?${qs}` : ""}`;

  const res = await fetch(url, {
    method: "GET",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Error al obtener el recurso");
  }
  return data;
}
```

### Paso 3: Integración en Componente / Página
- **Imports:** Importar la función y tipos sin duplicar imports existentes.
- **Estado (State):**
  - Estado de datos tipado (`useState<T[]>([])`).
  - Estado de carga (`useState(false)`).
  - Estados de paginación (`pagina`, `totalPaginas`, `total`).
- **Efecto (`useEffect`):**
  - Disparar la carga cuando la pestaña o el ID del torneo estén activos.
  - Asegurar dependencias limpias para evitar bucles de renderizado (Throttler 429).
- **JSX:**
  - Mostrar feedback de carga (`Cargando...` o spinners).
  - Estado vacío descriptivo.
  - Paginación conectada al backend (`totalElementos={total}`).
