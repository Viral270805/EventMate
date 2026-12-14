
import { App } from "@modelcontextprotocol/ext-apps";

const root = document.querySelector<HTMLDivElement>("#app")!;

root.innerHTML = `
  <main style="font-family:Arial,sans-serif;padding:24px;background:#f5f7fb;min-height:100vh;color:#172033">
    <h1>EventMate</h1>
    <p>AI-Powered Event Management Assistant</p>
    <p id="connection">Connecting to MCP Host...</p>
    <button id="refresh" style="padding:10px 18px;border:0;border-radius:8px;background:#4f46e5;color:white;cursor:pointer">
      Refresh Events
    </button>
    <section id="events" style="margin-top:20px"></section>
    <p id="error" style="color:#b91c1c"></p>
  </main>
`;

const connection = document.querySelector("#connection")!;
const eventsContainer = document.querySelector("#events")!;
const errorContainer = document.querySelector("#error")!;
const refreshButton = document.querySelector<HTMLButtonElement>("#refresh")!;

const app = new App({
  name: "EventMate MCP App",
  version: "1.0.0"
});

function showEvents(data: any) {
  const events = data?.structuredContent?.events;

  if (!Array.isArray(events)) {
    eventsContainer.textContent =
      data?.content?.find((item: any) => item.type === "text")?.text ??
      "No event information received.";
    return;
  }

  if (events.length === 0) {
    eventsContainer.textContent = "No events available.";
    return;
  }

  eventsContainer.innerHTML = events.map((event: any) => `
    <article style="background:white;padding:18px;margin:12px 0;border-radius:12px;box-shadow:0 2px 8px #0001">
      <h3>${escapeHtml(event.name)}</h3>
      <p>Date: ${escapeHtml(event.date)}</p>
      <p>Time: ${escapeHtml(event.time ?? "")}</p>
      <p>Venue: ${escapeHtml(event.venue)}</p>
      <p>Registrations: ${Number(event.registrations)} / ${Number(event.capacity)}</p>
    </article>
  `).join("");
}

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]!);
}

app.ontoolresult = (result) => {
  showEvents(result);
};

refreshButton.addEventListener("click", async () => {
  errorContainer.textContent = "";
  refreshButton.disabled = true;

  try {
    const result = await app.callServerTool({
      name: "list_events",
      arguments: {}
    });
    showEvents(result);
  } catch (error) {
    errorContainer.textContent = String(error);
  } finally {
    refreshButton.disabled = false;
  }
});

app.onerror = (error) => {
  errorContainer.textContent = String(error);
};

app.connect()
  .then(() => {
    connection.textContent = "Connected to MCP Host";
  })
  .catch((error) => {
    connection.textContent = "MCP Host connection failed";
    errorContainer.textContent = String(error);
  });
