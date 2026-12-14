# CustodiApp · Custodia y Manutención

Aplicación web construida con **React + Vite** para llevar el registro compartido de los días de custodia, vacaciones, festivos, días de colegio y pagos de manutención.

## Funcionalidades

- **Calendario interactivo**:
  - Reparto semanal automático (**Lunes y Miércoles**: Anabel, **Martes y Jueves**: Alberto, **Viernes a Domingo**: fines de semana alternos).
  - **Festivos nacionales en España**: marcados visualmente y asignados al progenitor del fin de semana si son consecutivos previos o posteriores.
  - **Días de colegio**: indicados con la sección `COLE` en días lectivos.
  - **Vacaciones (Verano, Semana Santa y Navidad)**: prioridad automática sobre el reparto semanal y alternancia anual a partir de 2026.
  - **Notas por día**: añade recordatorios (recogidas, citas médicas, etc.).
- **Cambios con validación mutua**:
  - Selector de sesión (**Alberto** / **Anabel**).
  - Las solicitudes de cambio requieren la validación de ambos progenitores antes de aplicarse al calendario.
- **Pagos de manutención**:
  - Registro de pagos, conceptos, estado (*Pagado* / *Pendiente*), filtros por año y exportación a **CSV**.
- **Sincronización y copias de seguridad**:
  - Backend en **Vercel Serverless Functions (`/api`) + Neon (PostgreSQL)** con respaldo automático en `localStorage`.
  - Exportación e importación completa en **JSON**.

## Despliegue en Vercel + Neon (PostgreSQL)

1. Crea una base de datos en [Neon](https://neon.tech/) (o desde **Vercel → Storage → Neon**) y ejecuta el SQL de [`db/schema.sql`](db/schema.sql) en el **SQL Editor**.
2. Añade las variables de entorno en **Vercel → Environment Variables** (o en `.env` para desarrollo local con `vercel dev`):
   - `DATABASE_URL` (cadena de conexión PostgreSQL de Neon)
   - `AUTH_SECRET` (clave secreta para firmar los tokens JWT de sesión)
   - `SMTP_USER` y `SMTP_PASS` (opcional, para envío de correos y recuperación de contraseña)

## Desarrollo local

```bash
npm install
npm run dev
```

