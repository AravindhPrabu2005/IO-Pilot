import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mcpClient = null;

// Reset the cached client so next call forces a reconnect
function resetMcpClient() {
  console.log('Resetting MCP client connection...');
  try {
    if (mcpClient) mcpClient.close?.();
  } catch (e) { /* ignore close errors */ }
  mcpClient = null;
}

export async function initMcpClient() {
  if (mcpClient) return mcpClient;

  const serverPath = path.resolve(__dirname, '../../../mcp-server/src/index.js');
  console.log(`Initializing MCP Client connection to server at: ${serverPath}`);

  try {
    mcpClient = new Client(
      {
        name: 'iopilot-backend-client',
        version: '1.0.0',
      },
      {
        capabilities: {},
      }
    );

    const transport = new StdioClientTransport({
      command: 'node',
      args: [serverPath],
    });

    await mcpClient.connect(transport);
    console.log('Connected to MCP Server successfully over stdio.');
    return mcpClient;
  } catch (error) {
    console.error(`Failed to initialize MCP client: ${error.message}`);
    mcpClient = null;
    throw error;
  }
}

export async function getMcpTools() {
  const client = await initMcpClient();
  try {
    const response = await client.listTools();
    return response.tools || [];
  } catch (error) {
    console.error(`Error listing MCP tools: ${error.message}`);
    // Reset and retry once on failure
    resetMcpClient();
    const retryClient = await initMcpClient();
    const retryResponse = await retryClient.listTools();
    return retryResponse.tools || [];
  }
}

export async function callMcpTool(name, args) {
  const client = await initMcpClient();
  try {
    const safeArgs = args && typeof args === 'object' ? args : {};
    console.log(`Calling MCP Tool: ${name} with arguments:`, JSON.stringify(safeArgs));
    const response = await client.callTool({
      name,
      arguments: safeArgs,
    });
    return response;
  } catch (error) {
    console.error(`Error calling MCP tool ${name}: ${error.message}. Retrying with fresh connection...`);
    // Reset and retry once
    resetMcpClient();
    const retryClient = await initMcpClient();
    const safeArgs = args && typeof args === 'object' ? args : {};
    const response = await retryClient.callTool({
      name,
      arguments: safeArgs,
    });
    return response;
  }
}
