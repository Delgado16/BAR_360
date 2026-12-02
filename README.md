# BAR_360 (`mi-negocio-pro-360`)

Sistema Inteligente de Administración para Negocios (**SaaS Multi-Tenant**), diseñado para gestionar operaciones, inventario, ventas, cocina, catálogos y finanzas desde una sola plataforma.

---

## Módulos del Sistema

- **Operación y Ventas:** `dashboard`, `sales` (ventas), `kitchen` (cocina), `products` (productos), `inventory` (inventario), `movements` (movimientos), `purchases` (compras).
- **Catálogos y Personas:** `customers` (clientes), `suppliers` (proveedores), `users` (usuarios y roles).
- **Finanzas y Análisis:** `cash` (caja), `cash-flow` (flujo de caja), `expenses` (gastos), `payables` (cuentas por pagar), `receivables` (cuentas por cobrar), `reconciliations` (conciliaciones), `income-statement` (estado de resultados), `pricing-simulator` (simulador de precios), `reports` (reportes).
- **Sistema:** `import` (importación desde Excel), `settings` (configuración).

---

## Tecnologías Utilizadas y Versiones

### Lenguaje, Runtime y Framework
| Tecnología | Versión | Propósito |
| --- | --- | --- |
| **Node.js** | `22` (`node:22-alpine`) | Entorno de ejecución |
| **TypeScript** | `^5.7.2` | Tipado estático |
| **Next.js** | `^15.1.4` | Framework full-stack (App Router) |
| **React / React DOM** | `^19.0.0` | Biblioteca de interfaz de usuario |

### Interfaz de Usuario y Estilos
| Tecnología | Versión | Propósito |
| --- | --- | --- |
| **Tailwind CSS** | `^3.4.17` | Estilos utilitarios |
| **PostCSS** | `^8.4.49` | Procesamiento de CSS |
| **Autoprefixer** | `^10.4.20` | Compatibilidad CSS entre navegadores |
| **Radix UI** | `^1.1.x` / `^2.1.x` | Primitivos accesibles (`avatar`, `dialog`, `dropdown-menu`, `label`, `select`, `separator`, `slot`, `switch`, `tabs`, `tooltip`) |
| **Lucide React** | `^0.471.0` | Iconografía |
| **next-themes** | `^0.4.4` | Soporte de tema claro/oscuro |
| **class-variance-authority** | `^0.7.1` | Variantes de componentes |
| **clsx** | `^2.1.1` | Composición condicional de clases |
| **tailwind-merge** | `^2.6.0` | Resolución de conflictos de clases Tailwind |

### Base de Datos, ORM y Autenticación
| Tecnología | Versión | Propósito |
| --- | --- | --- |
| **PostgreSQL** | `16` (`postgres:16-alpine`) | Base de datos relacional |
| **Prisma ORM** | `^6.2.1` | Modelado, migraciones y consultas (`prisma`, `@prisma/client`) |
| **Supabase** | `@supabase/supabase-js ^2.47.12`, `@supabase/ssr ^0.5.2` | Autenticación y conexión SSR/cliente |

### Formularios, Validación, Tablas y Gráficos
| Tecnología | Versión | Propósito |
| --- | --- | --- |
| **React Hook Form** | `^7.54.2` | Manejo de formularios |
| **@hookform/resolvers** | `^3.9.1` | Integración de validadores con React Hook Form |
| **Zod** | `^3.24.1` | Validación de esquemas y tipos |
| **TanStack React Table** | `^8.20.6` | Tablas interactivas |
| **Recharts** | `^2.15.0` | Gráficos y visualización de métricas |
| **Decimal.js** | `^10.4.3` | Cálculos financieros de precisión |

### Reportes y Documentos
| Tecnología | Versión | Propósito |
| --- | --- | --- |
| **ExcelJS** | `^4.4.0` | Lectura y exportación de hojas de cálculo Excel |
| **PDFKit** | `^0.16.0` | Generación de documentos PDF |

### Testing y Herramientas de Desarrollo
| Tecnología | Versión | Propósito |
| --- | --- | --- |
| **Vitest** | `^2.1.8` | Pruebas unitarias y de integración |
| **Playwright** | `^1.49.1` | Pruebas End-to-End (E2E) |
| **Testing Library** | `@testing-library/react ^16.1.0`, `@testing-library/jest-dom ^6.6.3` | Pruebas de componentes React |
| **tsx** | `^4.19.2` | Ejecución de scripts TypeScript (seed) |

---

## Guía de Uso e Instalación

### Opción A: Ejecución Local

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Configurar variables de entorno:**
   Copia el archivo `.env.example` a `.env` y completa tus credenciales:
   - `DATABASE_URL` y `DIRECT_URL` (conexión a PostgreSQL / Supabase)
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL` (por defecto `http://localhost:3000`)
   - `SESSION_COOKIE_SECRET` y `BILLING_WEBHOOK_SECRET`
   - `DISABLE_SUBSCRIPTION_LIMITS` (`"true"` para evaluar todas las funciones sin límites de suscripción)

3. **Preparar la base de datos:**
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

4. **Iniciar en modo desarrollo:**
   ```bash
   npm run dev
   ```
   La aplicación estará disponible en `http://localhost:3000`.

### Opción B: Ejecución con Docker

Con Docker y Docker Compose instalados, y tu archivo `.env` configurado:

```bash
docker compose up --build
```

Esto levantará un contenedor con **PostgreSQL 16** (`mi-negocio-pro-360-db`) y la aplicación **Next.js** (`mi-negocio-pro-360`) expuesta en el puerto `3000`.

---

## Scripts Disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo de Next.js |
| `npm run build` | Compila la aplicación para producción |
| `npm run start` | Inicia la aplicación compilada en producción |
| `npm run lint` | Ejecuta el linter de Next.js |
| `npm run typecheck` | Verifica errores de TypeScript (`tsc --noEmit`) |
| `npm run test` | Ejecuta las pruebas con Vitest |
| `npm run test:watch` | Ejecuta Vitest en modo observación |
| `npm run test:e2e` | Ejecuta las pruebas E2E con Playwright |
| `npm run db:generate` | Genera el cliente de Prisma |
| `npm run db:migrate` | Ejecuta migraciones en desarrollo (`prisma migrate dev`) |
| `npm run db:deploy` | Aplica migraciones en producción (`prisma migrate deploy`) |
| `npm run db:seed` | Carga datos iniciales usando `prisma/seed.ts` |
