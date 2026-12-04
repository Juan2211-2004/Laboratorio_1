# 🎓 AcademicHub

*[Read in English](README.en.md)*

Plataforma para organizar tareas, evaluaciones, exposiciones y proyectos por materia.

**Aplicación en línea:** https://academichub-pwcv.onrender.com (Render, plan gratuito: la primera visita puede tardar cerca de un minuto).

| Capa | Tecnología | Carpeta |
|---|---|---|
| Frontend | HTML, CSS, JavaScript servido con Nginx | `frontend/`, `nginx/` |
| Backend | Node.js 22 + Express (API REST con JWT) | `backend/` |
| Base de datos | PostgreSQL 16 | `db/init.sql` |

```
Navegador ──► Nginx (puerto 8080) ──► /api/* ──► Backend Express (3000) ──► PostgreSQL (5432)
```

## Cómo ejecutarlo

Requisito: tener instalado [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
cp .env.example .env      # en Windows (PowerShell): copy .env.example .env
docker compose up --build
```

Abre **http://localhost:8080** e inicia sesión con el usuario definido en `.env`
(por defecto `estudiante@academichub.com` / `Academic123`).

Comandos útiles:

```bash
docker compose down          # detener los contenedores
docker compose down -v       # detener y BORRAR la base de datos (vuelve a ejecutar init.sql)
docker compose logs -f backend
docker compose exec db psql -U academichub -d academichub   # consola SQL
```

> `db/init.sql` solo se ejecuta cuando el volumen de la base de datos está vacío.
> Si cambias el esquema, usa `docker compose down -v` para recrearlo.

## Desplegar en Render

El archivo `render.yaml` crea en Render una base de datos PostgreSQL y un servicio web con la API y el frontend juntos (`Dockerfile` de la raíz).

1. En [Render](https://dashboard.render.com): **New → Blueprint** y elige este repositorio.
2. Escribe la contraseña del usuario de demostración en `DEMO_PASSWORD` y pulsa **Apply**.
3. Al terminar, la aplicación queda en la URL del servicio `academichub` (`https://academichub-xxxx.onrender.com`).

Si prefieres crearlo a mano (**New → Web Service**, runtime Docker), crea antes una base **New → Postgres** y define en el servicio `DATABASE_URL` (la *Internal Database URL* de esa base), `JWT_SECRET`, `DEMO_EMAIL` y `DEMO_PASSWORD`. Health check path: `/api/health`.

Al arrancar, el backend crea las tablas y las materias con `db/init.sql` y luego el usuario de demostración. En el plan gratuito el servicio se duerme tras 15 minutos sin uso (la primera visita tarda cerca de un minuto) y la base de datos gratuita vence a los 30 días.

## Pruebas

96 pruebas automatizadas en 4 niveles (unitarias, base de datos, API y navegador), que corren en GitHub Actions en cada push. Detalle y comandos en [`tests/README.md`](tests/README.md).

```bash
cd backend && npm test        # unitarias, sin Docker ni npm install
```

## API REST

Todas las rutas, excepto `login` y `health`, requieren la cabecera `Authorization: Bearer <token>`.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servidor y de la base de datos |
| POST | `/api/auth/login` | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | Usuario de la sesión |
| GET | `/api/subjects` | Lista de materias |
| GET | `/api/activities` | Actividades del usuario |
| POST | `/api/activities` | Crear: `{ title, type, subjectId, due, description }` |
| PUT | `/api/activities/:id` | Editar (mismos campos) |
| PATCH | `/api/activities/:id/complete` | `{ completed: true \| false }` |
| DELETE | `/api/activities/:id` | Eliminar |

`type` debe ser `Tarea`, `Evaluación`, `Exposición` o `Proyecto`. `due` va en formato ISO 8601.

## Modelo de datos

- **users**: `id`, `email` (único), `name`, `password_hash` (scrypt, nunca texto plano)
- **subjects**: `id`, `name`, `color`, `icon`, `description`
- **activities**: `id` (UUID), `user_id` → users, `subject_id` → subjects, `title`, `type`, `description`, `due`, `completed`, `completed_at`

Cada usuario solo puede ver y modificar sus propias actividades.

## Seguridad

- Las contraseñas se guardan cifradas con scrypt y la sesión usa tokens JWT firmados.
- Secretos y contraseñas viven en `.env`, que **no** se sube a GitHub.
- PostgreSQL solo se publica en `127.0.0.1`, no en la red.
