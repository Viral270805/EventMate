import { generateInvitation } from './utils/generateInvitation';
import { useEffect, useState } from "react";
import axios from "axios";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";
import {
  CalendarDays, Users, ClipboardList, Plus, RefreshCw,
  Send, Bot, Sparkles, X, LayoutDashboard, ChartNoAxesCombined,Clock, MapPin
} from "lucide-react";
import "./index.css";

const API = "http://localhost:3001";
const chartColors = ["#635bff", "#16a085", "#f39c12", "#e76f51"];

type Page = "Dashboard" | "Events" | "Participants" | "Tasks" | "Analytics";

type EventItem = {
  id: number;
  name: string;
  description: string;
  date: string;
  time: string;
  venue: string;
  capacity: number;
  registrations: number;
};

type Participant = {
  id: number;
  event_id: number;
  name: string;
  email: string;
  registered_at: string;
  eventName: string;
};

type Task = {
  id: number;
  event_id: number;
  title: string;
  status: "Pending" | "In Progress" | "Completed";
};

type DashboardData = {
  totalEvents: number;
  totalRegistrations: number;
  pendingTasks: number;
  upcomingEvents: number;
};

type ChatMessage = {
  role: "user" | "ai";
  text: string;
};

function App() {
  const [activePage, setActivePage] = useState<Page>("Dashboard");

  const [dashboard, setDashboard] = useState<DashboardData>({
    totalEvents: 0,
    totalRegistrations: 0,
    pendingTasks: 0,
    upcomingEvents: 0
  });

  const [events, setEvents] = useState<EventItem[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showEventForm, setShowEventForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);

  const [eventForm, setEventForm] = useState({
    name: "",
    description: "",
    date: "",
    time: "",
    venue: "",
    capacity: 100
  });

  const [participantForm, setParticipantForm] = useState({
    eventId: "",
    name: "",
    email: ""
  });

  const [taskForm, setTaskForm] = useState({
    eventId: "",
    title: ""
  });

  // AI chat states
  const [chatOpen, setChatOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "ai",
      text: "Hello! I'm EventMate AI. Ask me about your events, registrations, capacity or analytics."
    }
  ]);

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [dashboardRes, eventsRes, tasksRes] = await Promise.all([
        axios.get(`${API}/api/dashboard`),
        axios.get(`${API}/api/events`),
        axios.get(`${API}/api/tasks`)
      ]);

      setDashboard(dashboardRes.data);
      setEvents(eventsRes.data);
      setTasks(tasksRes.data);

      // Fetch participants for every event
      const participantResponses = await Promise.all(
        eventsRes.data.map((event: EventItem) =>
          axios.get(`${API}/api/events/${event.id}/participants`)
        )
      );

      const allParticipants: Participant[] = [];

      participantResponses.forEach((response, index) => {
        response.data.forEach((participant: any) => {
          allParticipants.push({
            ...participant,
            event_id: eventsRes.data[index].id,
            eventName: eventsRes.data[index].name
          });
        });
      });

      setParticipants(allParticipants);
    } catch (err) {
      console.error(err);
      setError("Unable to load data. Check that the backend is running on port 3001.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // Create event
  async function createEvent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    try {
      await axios.post(`${API}/api/events`, eventForm);

      setEventForm({
        name: "",
        description: "",
        date: "",
        time: "",
        venue: "",
        capacity: 100
      });

      setShowEventForm(false);
      setNotice("Event created successfully.");
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || "Unable to create event.");
    }
  }


// Register participant and generate invitation PDF
async function registerParticipant(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();

  try {
    // Find the selected event
    const selectedEvent = events.find(
      event => event.id === Number(participantForm.eventId)
    );

    if (!selectedEvent) {
      alert("Please select a valid event.");
      return;
    }

    // Save participant registration in database
    await axios.post(`${API}/api/register`, {
      eventId: Number(participantForm.eventId),
      name: participantForm.name,
      email: participantForm.email
    });

    // Generate personalized invitation after successful registration
    generateInvitation({
      participantName: participantForm.name,
      participantEmail: participantForm.email,
      eventName: selectedEvent.name,
      eventDescription: selectedEvent.description,
      eventDate: selectedEvent.date,
      eventTime: selectedEvent.time || "To be announced",
      eventVenue: selectedEvent.venue
    });

    // Clear form
    setParticipantForm({
      eventId: "",
      name: "",
      email: ""
    });

    // Show confirmation
    setNotice("Registration successful! Your invitation PDF has been downloaded.");

    // Refresh application data
    await loadData();

  } catch (err: any) {
    console.error("Registration error:", err);
    alert(err.response?.data?.error || "Unable to register participant.");
  }
}


  // Create task
  async function createTask(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    try {
      await axios.post(`${API}/api/tasks`, {
        eventId: Number(taskForm.eventId),
        title: taskForm.title
      });

      setTaskForm({ eventId: "", title: "" });
      setShowTaskForm(false);
      setNotice("Task created successfully.");
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || "Unable to create task.");
    }
  }

  // Update task status
  async function updateTaskStatus(id: number, status: Task["status"]) {
    try {
      await axios.patch(`${API}/api/tasks/${id}`, { status });
      setNotice("Task status updated.");
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || "Unable to update task.");
    }
  }

  // AI assistant
  async function sendMessage(text?: string) {
    const userQuestion = (text ?? question).trim();

    if (!userQuestion || chatLoading) return;

    setMessages(prev => [...prev, { role: "user", text: userQuestion }]);
    setQuestion("");
    setChatLoading(true);

    try {
      const response = await axios.post(`${API}/api/chat`, {
        question: userQuestion
      });

      setMessages(prev => [
        ...prev,
        { role: "ai", text: response.data.answer || "No answer received." }
      ]);
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          role: "ai",
          text: err.response?.data?.error || "AI assistant connection failed."
        }
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  const cards = [
    { title: "Total Events", value: dashboard.totalEvents, icon: CalendarDays },
    { title: "Registrations", value: dashboard.totalRegistrations, icon: Users },
    { title: "Upcoming Events", value: dashboard.upcomingEvents, icon: Clock },
    { title: "Pending Tasks", value: dashboard.pendingTasks, icon: ClipboardList }
  ];

  const analyticsData = events.map(event => ({
    name: event.name,
    registrations: event.registrations,
    remaining: Math.max(0, event.capacity - event.registrations)
  }));

  const taskCounts = [
    { name: "Pending", value: tasks.filter(t => t.status === "Pending").length },
    { name: "In Progress", value: tasks.filter(t => t.status === "In Progress").length },
    { name: "Completed", value: tasks.filter(t => t.status === "Completed").length }
  ].filter(item => item.value > 0);

  function pageTitle() {
    return activePage === "Dashboard" ? "Dashboard" : activePage;
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">Event<span>Mate</span></div>
        <p className="menu-label">WORKSPACE</p>

        <button className={`menu ${activePage === "Dashboard" ? "active" : ""}`} onClick={() => setActivePage("Dashboard")}>
          <LayoutDashboard size={18} /> Dashboard
        </button>

        <button className={`menu ${activePage === "Events" ? "active" : ""}`} onClick={() => setActivePage("Events")}>
          <CalendarDays size={18} /> Events
        </button>

        <button className={`menu ${activePage === "Participants" ? "active" : ""}`} onClick={() => setActivePage("Participants")}>
          <Users size={18} /> Participants
        </button>

        <button className={`menu ${activePage === "Tasks" ? "active" : ""}`} onClick={() => setActivePage("Tasks")}>
          <ClipboardList size={18} /> Tasks
        </button>

        <button className={`menu ${activePage === "Analytics" ? "active" : ""}`} onClick={() => setActivePage("Analytics")}>
          <ChartNoAxesCombined size={18} /> Analytics
        </button>

        <div className="sidebar-bottom">AI-Powered Event Management</div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h2>{pageTitle()}</h2>
            <p>Welcome to your EventMate workspace.</p>
          </div>

          <button className="refresh" onClick={loadData} disabled={loading}>
            <RefreshCw size={16} /> Refresh
          </button>
        </header>

        {error && <div className="error">{error}</div>}
        {notice && (
          <div className="notice">
            {notice}
            <button onClick={() => setNotice("")}>×</button>
          </div>
        )}

        {/* DASHBOARD PAGE */}
        {activePage === "Dashboard" && (
          <>
            <section className="stats">
              {cards.map(card => {
                const Icon = card.icon;
                return (
                  <div className="stat-card" key={card.title}>
                    <div className="stat-top">
                      <span>{card.title}</span>
                      <Icon size={21} />
                    </div>
                    <h1>{card.value}</h1>
                  </div>
                );
              })}
            </section>

            <section className="content-grid">
              <div className="panel">
                <div className="panel-heading">
                  <div>
                    <h3>Recent Events</h3>
                    <p>Manage your college events.</p>
                  </div>
                  <button className="primary-btn" onClick={() => setActivePage("Events")}>
                    View Events
                  </button>
                </div>

                {events.length === 0 ? (
                  <div className="empty">No events created yet.</div>
                ) : events.slice(0, 5).map(event => (
                  <div className="event-item" key={event.id}>
                    <div className="event-icon"><CalendarDays /></div>
                    <div className="event-info">
                      <strong>{event.name}</strong>
                      <span>{event.date} · {event.venue}</span>
                      <span>{event.registrations} / {event.capacity} registrations</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="panel chart-panel">
                <h3>Event Registrations</h3>
                <p>Registrations across your events.</p>
                <div className="chart">
                  {events.length === 0 ? (
                    <div className="empty">Create an event to view analytics.</div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analyticsData}>
                        <XAxis dataKey="name" hide />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="registrations" fill="#635bff" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </section>

            <section className="ai-banner">
              <div>
                <span className="ai-tag">EVENTMATE AI</span>
                <h2>Your smart event assistant is ready!</h2>
                <p>Ask questions about events, registrations, schedules and reports.</p>
              </div>
              <div className="ai-symbol">✦</div>
            </section>
          </>
        )}

        {/* EVENTS PAGE */}
        {activePage === "Events" && (
          <section className="panel page-panel">
            <div className="panel-heading">
              <div>
                <h3>All Events</h3>
                <p>Create and manage your college events.</p>
              </div>
              <button className="primary-btn" onClick={() => setShowEventForm(!showEventForm)}>
                <Plus size={17} /> Create Event
              </button>
            </div>

            {showEventForm && (
              <form className="event-form" onSubmit={createEvent}>
                <h3>Create New Event</h3>
                <input placeholder="Event name" required value={eventForm.name} onChange={e => setEventForm({ ...eventForm, name: e.target.value })} />
                <input placeholder="Description" value={eventForm.description} onChange={e => setEventForm({ ...eventForm, description: e.target.value })} />
                <div className="form-row">
                  <input type="date" required value={eventForm.date} onChange={e => setEventForm({ ...eventForm, date: e.target.value })} />
                  <input type="time" value={eventForm.time} onChange={e => setEventForm({ ...eventForm, time: e.target.value })} />
                </div>
                <input placeholder="Venue" required value={eventForm.venue} onChange={e => setEventForm({ ...eventForm, venue: e.target.value })} />
                <input type="number" min="1" required placeholder="Maximum capacity" value={eventForm.capacity} onChange={e => setEventForm({ ...eventForm, capacity: Number(e.target.value) })} />
                <div className="form-actions">
                  <button type="button" className="cancel-btn" onClick={() => setShowEventForm(false)}>Cancel</button>
                  <button type="submit" className="primary-btn">Save Event</button>
                </div>
              </form>
            )}

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Date</th>
                    <th>Venue</th>
                    <th>Registrations</th>
                    <th>Capacity</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map(event => (
                    <tr key={event.id}>
                      <td>{event.name}</td>
                      <td>{event.date}</td>
                      <td><MapPin size={14} className="inline-icon" />{event.venue}</td>
                      <td>{event.registrations}</td>
                      <td>{event.capacity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {events.length === 0 && <div className="empty">No events available.</div>}
            </div>
          </section>
        )}

        {/* PARTICIPANTS PAGE */}
        {activePage === "Participants" && (
          <section className="panel page-panel">
            <div className="panel-heading">
              <div>
                <h3>Participant Management</h3>
                <p>Register students and view event participants.</p>
              </div>
            </div>

            <form className="event-form" onSubmit={registerParticipant}>
              <h3>Register New Participant</h3>
              <select required value={participantForm.eventId} onChange={e => setParticipantForm({ ...participantForm, eventId: e.target.value })}>
                <option value="">Select an event</option>
                {events.map(event => (
                  <option key={event.id} value={event.id}>{event.name}</option>
                ))}
              </select>
              <input required placeholder="Participant name" value={participantForm.name} onChange={e => setParticipantForm({ ...participantForm, name: e.target.value })} />
              <input required type="email" placeholder="Participant email" value={participantForm.email} onChange={e => setParticipantForm({ ...participantForm, email: e.target.value })} />
              <button type="submit" className="primary-btn" disabled={events.length === 0}>Register Participant</button>
            </form>

            <h3 className="subheading">Registered Participants ({participants.length})</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Event</th>
                    <th>Registration Date</th>
                  </tr>
                </thead>
                <tbody>
                  {participants.map((participant, index) => (
                    <tr key={participant.id ?? index}>
                      <td>{participant.name}</td>
                      <td>{participant.email}</td>
                      <td>{participant.eventName}</td>
                      <td>{participant.registered_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {participants.length === 0 && <div className="empty">No participants registered yet.</div>}
            </div>
          </section>
        )}

        {/* TASKS PAGE */}
        {activePage === "Tasks" && (
          <section className="panel page-panel">
            <div className="panel-heading">
              <div>
                <h3>Event Tasks</h3>
                <p>Organize and track event preparation work.</p>
              </div>
              <button className="primary-btn" onClick={() => setShowTaskForm(!showTaskForm)}>
                <Plus size={17} /> Add Task
              </button>
            </div>

            {showTaskForm && (
              <form className="event-form" onSubmit={createTask}>
                <h3>Create New Task</h3>
                <select required value={taskForm.eventId} onChange={e => setTaskForm({ ...taskForm, eventId: e.target.value })}>
                  <option value="">Select an event</option>
                  {events.map(event => (
                    <option key={event.id} value={event.id}>{event.name}</option>
                  ))}
                </select>
                <input required placeholder="Task title" value={taskForm.title} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} />
                <div className="form-actions">
                  <button type="button" className="cancel-btn" onClick={() => setShowTaskForm(false)}>Cancel</button>
                  <button type="submit" className="primary-btn" disabled={events.length === 0}>Save Task</button>
                </div>
              </form>
            )}

            <div className="task-list">
              {tasks.map(task => (
                <div className="task-item" key={task.id}>
                  <div>
                    <strong>{task.title}</strong>
                    <p>Event: {events.find(event => event.id === task.event_id)?.name ?? `#${task.event_id}`}</p>
                  </div>
                  <select value={task.status} onChange={e => updateTaskStatus(task.id, e.target.value as Task["status"])}>
                    <option>Pending</option>
                    <option>In Progress</option>
                    <option>Completed</option>
                  </select>
                </div>
              ))}
              {tasks.length === 0 && <div className="empty">No tasks yet. Add your first task!</div>}
            </div>
          </section>
        )}

        {/* ANALYTICS PAGE */}
        {activePage === "Analytics" && (
          <section className="analytics-page">
            <div className="stats">
              <div className="stat-card">
                <div className="stat-top"><span>Total Events</span><CalendarDays size={20} /></div>
                <h1>{dashboard.totalEvents}</h1>
              </div>
              <div className="stat-card">
                <div className="stat-top"><span>Total Registrations</span><Users size={20} /></div>
                <h1>{dashboard.totalRegistrations}</h1>
              </div>
              <div className="stat-card">
                <div className="stat-top"><span>Pending Tasks</span><ClipboardList size={20} /></div>
                <h1>{dashboard.pendingTasks}</h1>
              </div>
            </div>

            <div className="content-grid">
              <div className="panel">
                <h3>Registrations by Event</h3>
                <p>Compare participant registrations across events.</p>
                <div className="chart large-chart">
                  {events.length === 0 ? <div className="empty">No event data available.</div> : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analyticsData}>
                        <XAxis dataKey="name" />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="registrations" fill="#635bff" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="panel">
                <h3>Task Status Overview</h3>
                <p>Current task completion status.</p>
                <div className="chart large-chart">
                  {taskCounts.length === 0 ? <div className="empty">No task data available.</div> : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={taskCounts} dataKey="value" nameKey="name" outerRadius={85} label>
                          {taskCounts.map((entry, index) => (
                            <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            <div className="panel">
              <h3>Event Capacity Report</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Event</th><th>Capacity</th><th>Registrations</th><th>Remaining Seats</th></tr>
                  </thead>
                  <tbody>
                    {events.map(event => (
                      <tr key={event.id}>
                        <td>{event.name}</td>
                        <td>{event.capacity}</td>
                        <td>{event.registrations}</td>
                        <td>{Math.max(0, event.capacity - event.registrations)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* AI ASSISTANT */}
        <button className="ai-floating-button" onClick={() => setChatOpen(!chatOpen)}>
          {chatOpen ? <X size={20} /> : <Sparkles size={20} />}
          {chatOpen ? "Close Assistant" : "AI Assistant"}
        </button>

        {chatOpen && (
          <div className="chat-window">
            <div className="chat-header">
              <div>
                <Bot size={23} />
                <div>
                  <strong>EventMate AI</strong>
                  <small>Powered by LangChain + Groq</small>
                </div>
              </div>
              <button onClick={() => setChatOpen(false)}><X size={20} /></button>
            </div>

            <div className="chat-messages">
              {messages.map((message, index) => (
                <div key={index} className={`chat-message ${message.role}`}>
                  {message.role === "ai" && <Bot size={15} className="message-icon" />}
                  <span>{message.text}</span>
                </div>
              ))}
              {chatLoading && <div className="chat-message ai">EventMate AI is thinking...</div>}
            </div>

            <div className="chat-suggestions">
              <button onClick={() => sendMessage("List all events")} disabled={chatLoading}>List Events</button>
              <button onClick={() => sendMessage("Show event analytics")} disabled={chatLoading}>Analytics</button>
              <button onClick={() => sendMessage("How many students registered for TechFest 2026?")} disabled={chatLoading}>Registrations</button>
            </div>

            <form className="chat-input" onSubmit={e => { e.preventDefault(); sendMessage(); }}>
              <input value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask about your events..." disabled={chatLoading} />
              <button type="submit" disabled={chatLoading || !question.trim()}><Send size={18} /></button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
