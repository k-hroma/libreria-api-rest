# La Palacio — Sistema de Gestión Editorial

**Full Stack en producción** para una librería independiente. Backend API REST con autenticación avanzada · React SPA con gestión de sesión sin localStorage.

🔗 [Frontend en Vercel](https://librerialapalacio.vercel.app) · [Backend en Render](https://backend-libreria-lapalacio-api-rest.onrender.com)

---

## El problema que resuelve

Una librería independiente con catálogo de libros y fanzines manejaba su inventario manualmente. Necesitaba digitalizar el catálogo, habilitar búsqueda para clientes y dar a su equipo un panel de administración seguro. El desafío técnico principal: construir un sistema de autenticación robusto para un contexto donde el backend vive en un servidor y el frontend en otro dominio (Render + Vercel), sin comprometer seguridad.

---

## Stack

| Capa          | Tecnología                           | Por qué                                                |
| ------------- | ------------------------------------ | ------------------------------------------------------ |
| Backend       | Node.js 20 + Express + TypeScript    | ESM nativo, tipado estricto                            |
| Base de datos | MongoDB Atlas + Mongoose             | Flexibilidad para catálogo editorial variable          |
| Validación    | Zod 4                                | Runtime validation + type inference sincronizados      |
| Auth          | JWT + bcryptjs + cookie-parser       | Access tokens en memoria + refresh en httpOnly cookies |
| Frontend      | React 19 + Vite + TypeScript         | React 19 estable, build optimizado                     |
| Imágenes      | Cloudinary                           | Upload desde panel admin sin backend propio            |
| Deploy        | Vercel (frontend) + Render (backend) | Free tier con config de producción real                |

---

## Funcionalidades

**Catálogo público**

- Listado de libros, fanzines y novedades con filtros combinados
- Paginación incremental del catálogo público y búsqueda por páginas en administración
- Búsqueda full-text (título, autor, editorial) con fallback regex
- Perfil de autor/escritorx con biografía y libros relacionados
- Carrito con Context API y persistencia validada en `localStorage`, separada por usuario

**Panel de administración** (solo admin)

- CRUD completo de libros y escritorxs
- Listado paginado de libros por categoría
- Upload de imágenes de portada vía Cloudinary
- Registro de nuevos administradores (solo desde cuenta admin)
- Dashboard con estado del catálogo

**Autenticación**

- Login/registro con JWT de 15 minutos
- Sesión persistente con refresh tokens de 7 días
- Logout individual y logout de todos los dispositivos

**SEO y accesibilidad**

- Metadatos dinámicos por ruta, canonical URLs y páginas privadas/no útiles marcadas `noindex`
- Sitemap y `robots.txt` publicados en el frontend
- Modal de libro y menú móvil operables por teclado, con control y restauración del foco
- Nombres accesibles en los campos del formulario de contacto y del buscador

---

## Decisiones técnicas

### 1. Refresh Token Rotation con Token Family (OAuth 2.0 pattern)

El sistema de sesión implementa el patrón recomendado por OWASP para refresh tokens:

- El refresh token **no se guarda en la BD** — se guarda su hash bcrypt
- Cada sesión tiene un `tokenFamily` (UUID) que identifica la cadena de renovaciones
- Cada uso del refresh token genera uno nuevo; el anterior queda marcado como `replacedByTokenHash`
- Si se detecta reutilización de un token ya consumido → **todas las sesiones de esa familia se revocan automáticamente**
- Índice TTL en MongoDB elimina tokens expirados sin cron job

```
Login → refresh_token_plain + token_family en cookies httpOnly
        hash(refresh_token_plain) en BD

Refresh → busca por token_family, verifica hash, genera nuevo par
          si replacedByTokenHash existe → ataque detectado, revocar todo
```

**Por qué importa:** Si un atacante roba el refresh token de un usuario, el primer uso legítimo del usuario detecta la reutilización y cierra todas las sesiones. Sin esto, el atacante mantiene acceso indefinido.

### 2. Access token en memoria (no localStorage)

```typescript
// client.ts — store fuera del DOM
let accessToken: string | null = null;
```

El access token nunca toca `localStorage` ni `sessionStorage`. Vive en una variable de módulo. Esto elimina el vector de ataque XSS más común: scripts maliciosos inyectados no pueden leer el token.

El refresh token vive en una **cookie httpOnly** — inaccesible desde JavaScript por spec del navegador.

### 3. Cola de requests durante refresh (concurrency handling)

```typescript
let isRefreshing = false;
let refreshSubscribers: Array<(token: string) => void> = [];
```

Si 5 requests simultáneos reciben 401, solo **uno** llama a `/auth/refresh`. Los otros 4 se suscriben y reciben el nuevo token cuando el primero resuelve. Sin esto: 5 refresh simultáneos, condición de carrera en las cookies, comportamiento undefined.

Si el refresh falla, las solicitudes que estaban esperando se rechazan con el mismo error en lugar de quedar pendientes.

### 4. External Store Pattern con `useSyncExternalStore`

El estado de autenticación vive **fuera de React** en un store a nivel de módulo. `doRefresh()` se ejecuta al importar el módulo — antes del primer render de cualquier componente. Elimina el "flash de no-autenticado" al recargar la página con sesión activa.

`useSyncExternalStore` es la API interna que usan Zustand y Jotai. Implementarlo directamente demuestra comprensión del modelo de sincronización de React.

### 5. Cache con invalidación por prefijo

```typescript
// Clave estable independiente del orden de propiedades
const sorted = Object.fromEntries(
  Object.entries(filters).sort(([a], [b]) => a.localeCompare(b)),
);
// books:list:{"fanzine":true} === books:list:{"fanzine":true} siempre
```

Las búsquedas nunca se cachean (cada input de usuario requiere resultado fresco). Las mutaciones invalidan `books:*` completo. TTL diferenciado: 5 min para listas, 10 min para items individuales.

### 6. Seguridad en capa de configuración

- **CORS fail-fast:** Si `FRONTEND_URL` no está en producción, la app tira error al arrancar (no silenciosamente usa localhost)
- **Validación de origen en autenticación:** Las solicitudes de autenticación rechazan con `403` los orígenes que no están permitidos
- **Sanitización de errores:** Errores 5xx devuelven mensaje genérico en producción; 4xx pasan el mensaje original
- **Audit log sin PII:** Los logs de seguridad registran `userId`, IP, timestamp — nunca email ni nombre
- **Rate limiting diferenciado:** 100 req/15min general, 10 req/15min en endpoints de auth (con `skipSuccessfulRequests: true`)

### 7. Búsqueda en dos estrategias

```
Libros:
1. MongoDB $text index → resultados rankeados por relevancia
2. Si no hay resultados → fallback regex con escapeRegExp() y maxTimeMS(5000)
3. El fallback limitado por tiempo devuelve 503 si vence

Escritorxs:
1. MongoDB $text index → resultados rankeados por relevancia
2. Si no hay resultados → fallback regex con escapeRegExp()
3. Ambas consultas tienen maxTimeMS(5000); un timeout devuelve 503
```

`escapeRegExp` neutraliza input como `(.*)+` que podría causar backtracking exponencial en el motor de regex. Los fallbacks con timeout evitan que una búsqueda lenta ocupe recursos del servidor indefinidamente.

### 8. TypeScript con flags avanzados

```json
"noUncheckedIndexedAccess": true,    // array[0] es T | undefined, no T
"exactOptionalPropertyTypes": true,   // { a?: string } ≠ { a: string | undefined }
"strict": true
```

Estos flags son más estrictos que la configuración por defecto de `strict` y eliminan categorías completas de bugs en tiempo de compilación.

### 9. Paginación aditiva del catálogo

`GET /books/page` recibe `page` y `limit`, aplica filtros de categoría y devuelve `data` junto con `meta` (`totalItems`, `totalPages` y disponibilidad de páginas anterior y siguiente). Usa 24 elementos por página por defecto y limita el máximo a 100.

El catálogo público ofrece “Cargar más” y el panel admin muestra 50 libros por página. Se conserva `GET /books` para los flujos que todavía necesitan la lista completa, como la home.

### 10. SEO técnico y accesibilidad

El frontend actualiza título, descripción, canonical y Open Graph al cambiar de ruta. Las páginas de administración, búsqueda, login y registro se marcan `noindex`; el sitemap incluye las rutas públicas estables. El `index.html` no se cachea, los assets de Vite se cachean como inmutables y `robots.txt`/`sitemap.xml` tienen caché de una hora.

Como el frontend es una SPA de Vite, los metadatos por ruta se actualizan en el cliente; este mecanismo no reemplaza SSR ni prerenderizado para rastreadores que no ejecutan JavaScript.

---

## Valor social y cultural del proyecto

La librería es un espacio cultural independiente en Buenos Aires con foco en publicaciones de disidencias, fanzines y literatura fuera del circuito comercial. Digitalizar su catálogo no es solo una solución técnica: es infraestructura para visibilidad de editoriales y autores que no llegan a las plataformas mainstream.

El sistema de categorías (libros / fanzines / novedades) responde directamente a la lógica de curaduría de la librería, no a un modelo genérico de e-commerce.

---

## Setup local

```bash
# Backend
cd backend
npm install
cp .env.example .env   # configurar MONGO_URI, JWT_SECRET, FRONTEND_URL
npm run seed:admin     # crear primer administrador
npm run dev

# Frontend
cd frontend
npm install
cp .env.example .env   # configurar VITE_API_URL
npm run dev
```

**Variables de entorno requeridas (backend):**

| Variable               | Descripción                                                              |
| ---------------------- | ------------------------------------------------------------------------ |
| `MONGO_URI`            | Connection string de MongoDB Atlas                                       |
| `JWT_SECRET`           | Mínimo 32 caracteres aleatorios                                          |
| `FRONTEND_URL`         | URL del frontend en producción (requerido en prod)                       |
| `FIRST_ADMIN_EMAIL`    | Para el script de seed inicial                                           |
| `FIRST_ADMIN_PASSWORD` | Mínimo 8 caracteres, mayúscula, número y carácter especial; sin espacios |

**Health check:** `GET /health` devuelve estado de la app y conexión a BD (usado por Render para monitoreo).

---

## Próximos pasos

- [ ] Tests unitarios de `DataCache` y otros flujos del frontend
- [ ] Tests de integración con supertest (endpoints `/auth/login`, `/auth/refresh`, token reuse detection)
- [ ] Sistema de logs estructurados (Winston/Pino)
- [ ] Documentación OpenAPI con Swagger

---

## Autora

**Rocío Mendonca** — Full Stack Developer  
[LinkedIn](https://www.linkedin.com/in/rocio-mendonca/) · [GitHub](https://github.com/k-hroma)

_Full Stack con Node.js, React y TypeScript. Formación en comunicación social y artes audiovisuales. Enfoque en proyectos de cultura, derechos humanos y organizaciones de impacto social._
