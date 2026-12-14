
import "dotenv/config";
import { createAgent } from "langchain";
import { ChatGroq } from "@langchain/groq";
import { MCPAdapter } from "@langchain/mcp-adapters";
import path from "node:path";

if (!process.env.GROQ_API_KEY) {
  throw new Error("GROQ_API_KEY is missing from backend/.env");
}

const adapter = new MCPAdapter({
  servers: {
    eventmate: {
      command: process.execPath,
      args: ["--import", "tsx", path.resolve("src/mcpStdio.ts")]
    }
  }
});

const tools = await adapter.listTools();

console.log("EventMate MCP tools connected:", tools.map(t => t.name));

const model = new ChatGroq({
  model: "openai/gpt-oss-20b",
  temperature: 0
});

const agent = createAgent({
  model,
  tools,
  systemPrompt: `
You are EventMate AI, an intelligent college event management assistant.

Answer questions using the EventMate MCP tools.
Always retrieve actual database information before answering questions about events.
Never invent event names, dates, registrations or capacity.
Explain answers in simple language.
You may read event information and analytics.
You must not modify or delete any data.
`
});

export async function askEventMate(question: string): Promise<string> {
  const result = await agent.invoke({
    messages: [{ role: "user", content: question }]
  });

  const lastMessage = result.messages.at(-1);
  const content = lastMessage?.content;

  return typeof content === "string"
    ? content
    : JSON.stringify(content ?? "No response received.");
}

