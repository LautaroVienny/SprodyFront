# 🏆 Sprody — Frontend

Aplicación web para la gestión integral de torneos deportivos, desarrollada como proyecto académico para la materia **Proyecto de Desarrollo** (3.º año — Analista en Informática, UNSAdA).

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)

---

## ✨ Características principales

- **Vistas diferenciadas por rol:**
  - **Backoffice:** administración general de torneos, usuarios y configuración.
  - **Supervisor:** seguimiento y gestión operativa de competencias.
  - **Jugador:** consulta de fixture, resultados y perfil.
  - **Invitado:** acceso público a información de torneos.
- **Autenticación y seguridad:** flujos completos de inicio de sesión, registro, manejo de sesión mediante cookies `HttpOnly` y recuperación de contraseña.
- **Integración con API REST:** comunicación con el backend en NestJS.

---

## 🛠️ Stack tecnológico

| Categoría | Tecnología |
| :--- | :--- |
| Framework | Next.js |
| Librería UI | React |
| Lenguaje | TypeScript |
| Control de versiones | Git & GitHub |

---

## 🚀 Instalación y ejecución local

### Prerrequisitos
- Node.js (v18 o superior)
- npm o yarn
- Backend de Sprody en ejecución

### Pasos

1. **Clonar el repositorio**
   ```bash
   git clone https://github.com/LautaroVienny/SprodyFront.git
   cd SprodyFront
   ```

2. **Instalar dependencias**
   ```bash
   npm install
   ```

3. **Configurar variables de entorno**
   Crear un archivo `.env.local` en la raíz del proyecto:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:3000
   ```

4. **Ejecutar en modo desarrollo**
   ```bash
   npm run dev
   ```
   La aplicación estará disponible en `http://localhost:3000` (o el puerto configurado).

---

## 📸 Capturas

### Landing Page
![Landing Page](./docs/screenshots/Landingpage.png)

### Inicio de sesión
![Login](./docs/screenshots/Login.png)

### Registro
![Registro](./docs/screenshots/Registro.png)

---

## 📄 Documentación

- [Manual de Instalación](./docs/Manual%20de%20Instalaci%C3%B3n%20-%20Sprody.pdf)
- [Anexo Técnico](./docs/Anexo%20T%C3%A9cnico%20-%20Sprody.pdf)

---

## 👥 Equipo de desarrollo

- **Lautaro Vienny** 
- **Germán Campodónico**
- **Morena Calderón**
- **Catalina Palpebra**
