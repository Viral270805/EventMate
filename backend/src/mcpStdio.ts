
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { createEventMateServer } from "./mcpServer.js";

const server = createEventMateServer();
const transport = new StdioServerTransport();

await server.connect(transport);

console.error("EventMate MCP stdio server started.");
