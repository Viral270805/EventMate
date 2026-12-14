
import "dotenv/config";
import { createMcpExpressApp } from "@modelcontextprotocol/express";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import type { Request, Response } from "express";
import cors from "cors";
import { createEventMateServer } from "./mcpServer.js";

const PORT = 3002;

const app = createMcpExpressApp({
  host: "127.0.0.1"
});

app.use(cors({
  origin: [
    "http://localhost:8080",
    "http://127.0.0.1:8080"
  ],
  methods: ["GET", "POST", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "mcp-session-id",
    "mcp-protocol-version",
    "last-event-id"
  ],
  exposedHeaders: ["Mcp-Session-Id"]
}));

app.use((req, res, next) => {
  if (req.path !== "/mcp") {
    return next();
  }
  next();
});

app.all("/mcp", async (req: Request, res: Response) => {
  const server = createEventMateServer();

  const transport = new NodeStreamableHTTPServerTransport({
    sessionIdGenerator: undefined
  });

  res.on("close", () => {
    void transport.close().catch(() => {});
    void server.close().catch(() => {});
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP HTTP error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: "Internal MCP server error"
        },
        id: null
      });
    }
  }
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`EventMate MCP Apps: http://127.0.0.1:${PORT}/mcp`);
});
