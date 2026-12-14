
import { McpServer } from "@modelcontextprotocol/server";
import {
  registerAppTool,
  registerAppResource,
  RESOURCE_MIME_TYPE
} from "@modelcontextprotocol/ext-apps/server";
import * as z from "zod/v4";
import { readFile } from "node:fs/promises";
import path from "node:path";
import db from "./database.js";

const RESOURCE_URI = "ui://eventmate/dashboard.html";
const HTML_PATH = path.resolve("mcp-app.html");

export function createEventMateServer() {
  const server = new McpServer({
    name: "eventmate",
    version: "1.0.0"
  });

  registerAppTool(
    server,
    "list_events",
    {
      title: "View EventMate Events",
      description: "Get all events with registration counts.",
      inputSchema: z.object({}),
      _meta: { ui: { resourceUri: RESOURCE_URI } }
    },
    async () => {
      const events = db.prepare(`
        SELECT e.id, e.name, e.description, e.date, e.time,
               e.venue, e.capacity,
               COUNT(p.id) AS registrations
        FROM events e
        LEFT JOIN participants p ON p.event_id = e.id
        GROUP BY e.id
        ORDER BY e.date ASC
      `).all();

      return {
        content: [{
          type: "text",
          text: JSON.stringify(events)
        }],
        structuredContent: { events }
      };
    }
  );

  registerAppTool(
    server,
    "get_event_analytics",
    {
      title: "View Event Analytics",
      description: "Get event registrations, capacity and remaining seats.",
      inputSchema: z.object({}),
      _meta: { ui: { resourceUri: RESOURCE_URI } }
    },
    async () => {
      const analytics = db.prepare(`
        SELECT e.id, e.name, e.capacity,
               COUNT(p.id) AS registrations,
               MAX(e.capacity - COUNT(p.id), 0) AS remaining
        FROM events e
        LEFT JOIN participants p ON p.event_id = e.id
        GROUP BY e.id
        ORDER BY e.date ASC
      `).all();

      return {
        content: [{
          type: "text",
          text: JSON.stringify(analytics)
        }],
        structuredContent: { analytics }
      };
    }
  );

  registerAppTool(
    server,
    "get_event_participants",
    {
      title: "View Event Participants",
      description: "Get participants registered for an event.",
      inputSchema: z.object({
        eventId: z.number().int().positive()
      }),
      _meta: { ui: { resourceUri: RESOURCE_URI } }
    },
    async ({ eventId }) => {
      const event = db.prepare(
        "SELECT id, name FROM events WHERE id = ?"
      ).get(eventId);

      if (!event) {
        return {
          isError: true,
          content: [{
            type: "text",
            text: "Event not found."
          }]
        };
      }

      const participants = db.prepare(`
        SELECT id, name, email, registered_at
        FROM participants
        WHERE event_id = ?
        ORDER BY registered_at DESC
      `).all(eventId);

      return {
        content: [{
          type: "text",
          text: JSON.stringify(participants)
        }],
        structuredContent: {
          event,
          participants
        }
      };
    }
  );

  registerAppResource(
    server,
    "EventMate Dashboard",
    RESOURCE_URI,
    {
      description: "Interactive EventMate event management dashboard."
    },
    async () => {
      const html = await readFile(HTML_PATH, "utf-8");

      return {
        contents: [{
          uri: RESOURCE_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: html
        }]
      };
    }
  );

  return server;
}
