const fs = require("fs");
const path = require("path");
const express = require("express");
const config = require("./config");
const { pool, waitForDatabase } = require("./db");
const { hashPassword } = require("./password");
const { requireAuth, notFound, errorHandler } = require("./middleware");

const authRoutes = require("./routes/auth");
const subjectRoutes = require("./routes/subjects");
const activityRoutes = require("./routes/activities");

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "20kb" }));

// Comprobación de salud (la usa Docker para saber si el backend está listo).
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "ok" });
  } catch {
    res.status(503).json({ status: "error", database: "sin conexión" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/subjects", requireAuth, subjectRoutes);
app.use("/api/activities", requireAuth, activityRoutes);

// En Render (un solo servicio) el backend también sirve el frontend.
// Con Docker Compose STATIC_DIR no se define y el frontend lo sirve Nginx.
if (config.staticDir) {
  app.use(express.static(config.staticDir, { index: "login.html" }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(config.staticDir, "login.html")));
}

app.use(notFound);
app.use(errorHandler);

// Crea las tablas y las materias si se definió INIT_SQL (init.sql es idempotente).
// Con Docker Compose no hace falta: PostgreSQL ejecuta init.sql al crear el volumen.
async function ensureSchema() {
  if (!config.initSqlPath) return;
  await pool.query(fs.readFileSync(config.initSqlPath, "utf8"));
  console.log("Esquema de la base de datos verificado");
}

// Crea el usuario de demostración definido en .env, o actualiza su contraseña
// si ya existe, para que DEMO_PASSWORD siempre sea la contraseña vigente.
async function ensureDemoUser() {
  const { email, password, name } = config.demoUser;
  if (!email || !password) {
    console.log("Sin usuario de demostración: faltan DEMO_EMAIL o DEMO_PASSWORD");
    return;
  }
  const passwordHash = await hashPassword(password);
  const { rows } = await pool.query(
    `INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
     RETURNING (xmax = 0) AS created`,
    [email, name, passwordHash]
  );
  const action = rows[0].created ? "creado" : "actualizado";
  console.log(`Usuario de demostración ${action}: ${email}`);
}

async function start() {
  await waitForDatabase();
  await ensureSchema();
  await ensureDemoUser();
  const server = app.listen(config.port, () => {
    console.log(`API de AcademicHub escuchando en el puerto ${config.port}`);
  });

  // Cierre ordenado cuando Docker detiene el contenedor.
  const shutdown = () => {
    server.close(() => pool.end().then(() => process.exit(0)));
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

start().catch((error) => {
  console.error("No se pudo iniciar el servidor:", error);
  process.exit(1);
});
