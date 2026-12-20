require("dotenv").config();
const express = require("express");
const path = require("path");
const pool = require("./db");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const bad = (res, msg) => res.status(400).json({ error: msg });
const missing = (res, what) => res.status(404).json({ error: what + " not found" });
const isId = (v) => /^\d+$/.test(v);
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

const ROLES = ["reporter", "analyst", "admin"];
const SEVERITIES = ["low", "medium", "high", "critical"];
const STATUSES = ["open", "investigating", "resolved", "closed"];

app.get("/api/health", wrap(async (req, res) => {
  const r = await pool.query("SELECT NOW() AS now");
  res.json({ ok: true, now: r.rows[0].now });
}));

/* ---------- REPORTERS ---------- */
app.get("/api/reporters", wrap(async (req, res) => {
  const r = await pool.query("SELECT * FROM reporters ORDER BY id");
  res.json(r.rows);
}));

app.get("/api/reporters/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  const r = await pool.query("SELECT * FROM reporters WHERE id=$1", [req.params.id]);
  if (!r.rows.length) return missing(res, "Reporter");
  res.json(r.rows[0]);
}));

app.post("/api/reporters", wrap(async (req, res) => {
  const { full_name, email, department, role } = req.body;
  if (!full_name || !email) return bad(res, "full_name and email are required");
  if (!emailOk(email)) return bad(res, "Invalid email");
  if (role && !ROLES.includes(role)) return bad(res, "role must be reporter, analyst or admin");
  const r = await pool.query(
    "INSERT INTO reporters (full_name,email,department,role) VALUES ($1,$2,$3,$4) RETURNING *",
    [full_name.trim(), email.trim(), department || null, role || "reporter"]
  );
  res.status(201).json(r.rows[0]);
}));

app.put("/api/reporters/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  const { full_name, email, department, role } = req.body;
  if (!full_name || !email) return bad(res, "full_name and email are required");
  if (!emailOk(email)) return bad(res, "Invalid email");
  if (role && !ROLES.includes(role)) return bad(res, "role must be reporter, analyst or admin");
  const r = await pool.query(
    "UPDATE reporters SET full_name=$1,email=$2,department=$3,role=$4 WHERE id=$5 RETURNING *",
    [full_name.trim(), email.trim(), department || null, role || "reporter", req.params.id]
  );
  if (!r.rows.length) return missing(res, "Reporter");
  res.json(r.rows[0]);
}));

app.delete("/api/reporters/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  const r = await pool.query("DELETE FROM reporters WHERE id=$1 RETURNING id", [req.params.id]);
  if (!r.rows.length) return missing(res, "Reporter");
  res.json({ message: "Reporter deleted" });
}));

/* ---------- INCIDENTS ---------- */
app.get("/api/incidents", wrap(async (req, res) => {
  const r = await pool.query(
    `SELECT i.id,i.title,i.category,i.severity,i.status,i.reported_at,
            r.full_name AS reporter_name, r.department AS reporter_department
     FROM incidents i LEFT JOIN reporters r ON i.reporter_id=r.id
     ORDER BY i.reported_at DESC`
  );
  res.json(r.rows);
}));

app.get("/api/incidents/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  const r = await pool.query(
    `SELECT i.*, r.full_name AS reporter_name FROM incidents i
     LEFT JOIN reporters r ON i.reporter_id=r.id WHERE i.id=$1`, [req.params.id]);
  if (!r.rows.length) return missing(res, "Incident");
  res.json(r.rows[0]);
}));

app.post("/api/incidents", wrap(async (req, res) => {
  const { reporter_id, title, category, severity } = req.body;
  if (!title || !category || !severity) return bad(res, "title, category and severity are required");
  if (!SEVERITIES.includes(severity)) return bad(res, "Invalid severity");
  const r = await pool.query(
    "INSERT INTO incidents (reporter_id,title,category,severity) VALUES ($1,$2,$3,$4) RETURNING *",
    [reporter_id || null, title.trim(), category, severity]
  );
  res.status(201).json(r.rows[0]);
}));

app.put("/api/incidents/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  const { reporter_id, title, category, severity, status } = req.body;
  if (!title || !category || !severity) return bad(res, "title, category and severity are required");
  if (!SEVERITIES.includes(severity)) return bad(res, "Invalid severity");
  if (status && !STATUSES.includes(status)) return bad(res, "Invalid status");
  const r = await pool.query(
    `UPDATE incidents SET reporter_id=$1,title=$2,category=$3,severity=$4,status=COALESCE($5,status)
     WHERE id=$6 RETURNING *`,
    [reporter_id || null, title.trim(), category, severity, status || null, req.params.id]
  );
  if (!r.rows.length) return missing(res, "Incident");
  res.json(r.rows[0]);
}));

app.patch("/api/incidents/:id/status", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  if (!STATUSES.includes(req.body.status)) return bad(res, "Invalid status value");
  const r = await pool.query("UPDATE incidents SET status=$1 WHERE id=$2 RETURNING *",
    [req.body.status, req.params.id]);
  if (!r.rows.length) return missing(res, "Incident");
  res.json(r.rows[0]);
}));

app.delete("/api/incidents/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  await pool.query("DELETE FROM incident_updates WHERE incident_id=$1", [req.params.id]);
  await pool.query("DELETE FROM affected_assets WHERE incident_id=$1", [req.params.id]);
  const r = await pool.query("DELETE FROM incidents WHERE id=$1 RETURNING id", [req.params.id]);
  if (!r.rows.length) return missing(res, "Incident");
  res.json({ message: "Incident deleted" });
}));

/* ---------- INCIDENT UPDATES ---------- */
app.get("/api/incidents/:id/updates", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  const r = await pool.query(
    `SELECT u.*, r.full_name AS author_name FROM incident_updates u
     LEFT JOIN reporters r ON u.author_id=r.id
     WHERE u.incident_id=$1 ORDER BY u.created_at DESC`, [req.params.id]);
  res.json(r.rows);
}));

app.post("/api/incidents/:id/updates", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  const { note, author_id } = req.body;
  if (!note || !note.trim()) return bad(res, "note is required");
  const inc = await pool.query("SELECT id FROM incidents WHERE id=$1", [req.params.id]);
  if (!inc.rows.length) return missing(res, "Incident");
  const r = await pool.query(
    "INSERT INTO incident_updates (incident_id,author_id,note) VALUES ($1,$2,$3) RETURNING *",
    [req.params.id, author_id || null, note.trim()]
  );
  res.status(201).json(r.rows[0]);
}));

app.put("/api/updates/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  if (!req.body.note || !req.body.note.trim()) return bad(res, "note is required");
  const r = await pool.query("UPDATE incident_updates SET note=$1 WHERE id=$2 RETURNING *",
    [req.body.note.trim(), req.params.id]);
  if (!r.rows.length) return missing(res, "Update");
  res.json(r.rows[0]);
}));

app.delete("/api/updates/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Invalid id");
  const r = await pool.query("DELETE FROM incident_updates WHERE id=$1 RETURNING id", [req.params.id]);
  if (!r.rows.length) return missing(res, "Update");
  res.json({ message: "Update deleted" });
}));

/* ---------- ERROR HANDLING ---------- */
app.use("/api", (req, res) => res.status(404).json({ error: "Route not found" }));

app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === "23505") return res.status(400).json({ error: "Duplicate value (already exists)" });
  if (err.code === "23503") return res.status(400).json({ error: "Linked records exist or reference is invalid" });
  if (err.code === "23514" || err.code === "22P02") return res.status(400).json({ error: "Invalid data" });
  res.status(500).json({ error: "Internal server error" });
});
if (require.main === module) {
  app.listen(PORT, () => console.log("Server running on http://localhost:" + PORT));
}
module.exports = app;