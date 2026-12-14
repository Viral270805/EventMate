import { askEventMate } from "./agent.js";
import express from "express";
import cors from "cors";
import db from "./database.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", app: "EventMate" });
});

app.get("/api/dashboard", (_req, res) => {
  const events = db.prepare("SELECT COUNT(*) AS total FROM events").get() as any;
  const participants = db.prepare("SELECT COUNT(*) AS total FROM participants").get() as any;
  const tasks = db.prepare("SELECT COUNT(*) AS total FROM tasks WHERE status != 'Completed'").get() as any;
  const upcoming = db.prepare("SELECT COUNT(*) AS total FROM events WHERE date >= date('now')").get() as any;

  res.json({
    totalEvents: events.total,
    totalRegistrations: participants.total,
    pendingTasks: tasks.total,
    upcomingEvents: upcoming.total
  });
});

app.get("/api/events", (_req, res) => {
  const events = db.prepare(`
    SELECT e.*,
      (SELECT COUNT(*) FROM participants p WHERE p.event_id = e.id) AS registrations
    FROM events e ORDER BY e.date ASC
  `).all();

  res.json(events);
});

app.post("/api/events", (req, res) => {
  const { name, description = "", date, time = "", venue, capacity } = req.body;

  if (!name || !date || !venue || !Number.isInteger(capacity) || capacity < 1) {
    return res.status(400).json({ error: "Enter a name, date, venue and valid capacity." });
  }

  const result = db.prepare(`
    INSERT INTO events (name, description, date, time, venue, capacity)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(name, description, date, time, venue, capacity);

  res.status(201).json({ message: "Event created", id: result.lastInsertRowid });
});

app.post("/api/register", (req, res) => {
  const { eventId, name, email } = req.body;

  if (!eventId || !name || !email) {
    return res.status(400).json({ error: "Event, name and email are required." });
  }

  const event = db.prepare("SELECT * FROM events WHERE id = ?").get(eventId) as any;
  if (!event) return res.status(404).json({ error: "Event not found." });

  const count = db.prepare(
    "SELECT COUNT(*) AS total FROM participants WHERE event_id = ?"
  ).get(eventId) as any;

  if (count.total >= event.capacity) {
    return res.status(400).json({ error: "Event is full." });
  }

  try {
    const result = db.prepare(
      "INSERT INTO participants (event_id, name, email) VALUES (?, ?, ?)"
    ).run(eventId, name, email);

    res.status(201).json({ message: "Registration successful", id: result.lastInsertRowid });
  } catch {
    res.status(400).json({ error: "Registration failed." });
  }
});

app.get("/api/events/:id/participants", (req, res) => {
  const participants = db.prepare(
    "SELECT * FROM participants WHERE event_id = ? ORDER BY registered_at DESC"
  ).all(req.params.id);

  res.json(participants);
});

app.get("/api/tasks", (_req, res) => {
  res.json(db.prepare("SELECT * FROM tasks ORDER BY id DESC").all());
});

app.post("/api/tasks", (req, res) => {
  const { eventId, title } = req.body;
  if (!eventId || !title) return res.status(400).json({ error: "Event and task title are required." });

  const result = db.prepare(
    "INSERT INTO tasks (event_id, title) VALUES (?, ?)"
  ).run(eventId, title);

  res.status(201).json({ id: result.lastInsertRowid, message: "Task added" });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { question } = req.body;

    if (!question || typeof question !== "string") {
      return res.status(400).json({ error: "Question is required." });
    }

    const answer = await askEventMate(question);
    res.json({ answer });
  } catch (error) {
    console.error("AI error:", error);
    res.status(500).json({ error: "AI assistant failed. Check backend terminal." });
  }
});
app.patch("/api/tasks/:id", (req, res) => {
  const { status } = req.body;
  if (!["Pending", "In Progress", "Completed"].includes(status)) {
    return res.status(400).json({ error: "Invalid task status." });
  }

  const result = db.prepare("UPDATE tasks SET status = ? WHERE id = ?").run(status, req.params.id);
  if (!result.changes) return res.status(404).json({ error: "Task not found." });

  res.json({ message: "Task updated" });
});

app.get("/api/analytics", (_req, res) => {
  const data = db.prepare(`
    SELECT e.name, COUNT(p.id) AS registrations, e.capacity
    FROM events e
    LEFT JOIN participants p ON p.event_id = e.id
    GROUP BY e.id ORDER BY e.date
  `).all();

  res.json(data);
});

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, () => console.log(`EventMate API running at http://localhost:${PORT}`));
