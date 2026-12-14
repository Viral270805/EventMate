
import { createMcpExpressApp } from "@modelcontextprotocol/express";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import { McpServer } from "@modelcontextprotocol/server";
import {
  registerAppTool,
  registerAppResource,
  RESOURCE_MIME_TYPE
} from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";
import db from "./database.js";

const resourceUri = "ui://eventmate/events.html";

function createEventMateServer() {
  const server = new McpServer({
    name: "eventmate",
    version: "2.0.0"
  });

  registerAppTool(
    server,
    "list_events",
    {
      title: "View EventMate Events",
      description: "Display all events and registration counts.",
      inputSchema: z.object({}),
      _meta: { ui: { resourceUri } }
    },
    async () => {
      const events = db.prepare(`
        SELECT e.id, e.name, e.date, e.time, e.venue, e.capacity,
               COUNT(p.id) AS registrations
        FROM events e
        LEFT JOIN participants p ON p.event_id = e.id
        GROUP BY e.id
        ORDER BY e.date
      `).all();

      return {
        content: [{ type: "text", text: JSON.stringify(events) }],
        structuredContent: { events }
      };
    }
  );

  server.registerTool(
    "get_event_analytics",
    {
      description: "Get registration and remaining capacity for every event.",
      inputSchema: z.object({})
    },
    async () => {
      const data = db.prepare(`
        SELECT e.name, e.capacity,
               COUNT(p.id) AS registrations,
               e.capacity - COUNT(p.id) AS remaining
        FROM events e
        LEFT JOIN participants p ON p.event_id = e.id
        GROUP BY e.id
      `).all();

      return {
        content: [{ type: "text", text: JSON.stringify(data) }]
      };
    }
  );

  server.registerTool(
    "get_event_participants",
    {
      description: "Get participants for an event.",
      inputSchema: z.object({
        eventId: z.number().int().positive()
      })
    },
    async ({ eventId }) => {
      const data = db.prepare(
        "SELECT name, email, registered_at FROM participants WHERE event_id = ?"
      ).all(eventId);

      return {
        content: [{ type: "text", text: JSON.stringify(data) }]
      };
    }
  );

  registerAppResource(
    server,
    "EventMate Events UI",
    resourceUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async () => {
      const html = await fs.readFile(
        path.resolve(process.cwd(), "../frontend/dist-mcp/mcp-app.html"),
        "utf8"
      );

      return {
        contents: [{
          uri: resourceUri,
          mimeType: RESOURCE_MIME_TYPE,
          text: html
        }]
      };
    }
  );

  return server;
}

const app = createMcpExpressApp({ host: "127.0.0.1" });

app.all("/mcp", async (req, res) => {
  const server = createEventMateServer();
  const transport = new NodeStreamableHTTPServerTransport({
    sessionIdGenerator: undefined
  });

  res.on("close", () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP HTTP error:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: "MCP request failed" });
    }
  }
});

const port = 3002;
app.listen(port, "127.0.0.1", () => {
  console.log(`EventMate MCP HTTP server: http://127.0.0.1:${port}/mcp`);
});
