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
  - Soporte para **Supabase** (datos compartidos en la nube entre dispositivos) con respaldo automático en `localStorage`.
  - Exportación e importación completa en **JSON**.

## Despliegue en Vercel + Supabase

1. Crea un proyecto en [Supabase](https://supabase.com/) y ejecuta el SQL de [`supabase/schema.sql`](supabase/schema.sql) en el **SQL Editor**.
2. Copia `.env.example` a `.env` (para desarrollo local) o añade las variables en **Vercel → Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

## Desarrollo local

```bash
npm install
npm run dev
```
