
import { useEffect, useMemo, useState } from "react";
import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";

type EventItem = {
  id: number;
  name: string;
  date: string;
  time: string;
  venue: string;
  capacity: number;
  registrations: number;
};

function MCPEventMate() {
  const [status, setStatus] = useState("Connecting...");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [error, setError] = useState("");

  const app = useMemo(
    () =>
      new App(
        { name: "EventMate MCP App", version: "1.0.0" },
        {}
      ),
    []
  );

  useEffect(() => {
    let mounted = true;

    app.ontoolresult = (result) => {
      if (!mounted) return;

      const data = result.structuredContent as
        | { events?: EventItem[] }
        | undefined;

      if (Array.isArray(data?.events)) {
        setEvents(data.events);
        setError("");
      } else {
        setError("No event data was returned.");
      }
    };

    const transport = new PostMessageTransport(
      window.parent,
      window.parent
    );

    app.connect(transport)
      .then(() => {
        if (mounted) setStatus("Connected to MCP Host");
      })
      .catch((err: unknown) => {
        if (mounted) {
          setStatus("Connection failed");
          setError(
            err instanceof Error ? err.message : String(err)
          );
        }
      });

    return () => {
      mounted = false;
      void app.close();
    };
  }, [app]);

  async function refreshEvents() {
    setError("");

    try {
      await app.callServerTool({
        name: "list_events",
        arguments: {}
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <main style={{
      fontFamily: "Arial, sans-serif",
      padding: 24,
      background: "#f5f7fb",
      minHeight: "100vh",
      color: "#172033"
    }}>
      <h1>EventMate</h1>
      <p>AI-Powered Event Management Assistant</p>

      <p><strong>Status:</strong> {status}</p>

      <button
        onClick={refreshEvents}
        style={{
          padding: "11px 20px",
          border: 0,
          borderRadius: 8,
          background: "#4f46e5",
          color: "white",
          cursor: "pointer"
        }}
      >
        Refresh Events
      </button>

      {error && (
        <p style={{ color: "#b91c1c" }}>{error}</p>
      )}

      {events.map((event) => (
        <article
          key={event.id}
          style={{
            background: "white",
            padding: 18,
            marginTop: 16,
            borderRadius: 12,
            boxShadow: "0 2px 8px #0001"
          }}
        >
          <h3>{event.name}</h3>
          <p>Date: {event.date}</p>
          <p>Time: {event.time}</p>
          <p>Venue: {event.venue}</p>
          <p>
            Registrations: {event.registrations} / {event.capacity}
          </p>
        </article>
      ))}

      {events.length === 0 && !error && (
        <p>No events loaded yet. Use Refresh Events.</p>
      )}
    </main>
  );
}

export default MCPEventMate;
