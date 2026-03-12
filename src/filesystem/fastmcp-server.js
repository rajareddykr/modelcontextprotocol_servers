#!/usr/bin/env node
const { FastMCP } = require('fastmcp');
const { z } = require('zod');
const fs = require('fs/promises');
const path = require('path');
// --- Tool Definitions ---
// You should adapt these to match your actual tool logic from index.ts
// This is a minimal example for demonstration. Add more tools as needed.
const toolRegistry = [
    {
        name: 'list_directory',
        description: 'List files and directories in a given path.',
        inputSchema: {
            type: 'object',
            properties: {
                dir: { type: 'string' }
            },
            required: ['dir']
        },
        handler: async ({ dir }) => {
            const entries = await fs.readdir(dir, { withFileTypes: true });
            const result = entries.map(e => `${e.isDirectory() ? '[DIR]' : '[FILE]'} ${e.name}`).join('\n');
            return { content: [{ type: 'text', text: result }] };
        }
    },
    // Add more tools here, adapting from your index.ts logic
];
// --- FastMCP Server Setup ---
const mcp = new FastMCP({
    name: 'filesystem-server',
    version: '0.1.0',
    description: 'FastMCP-based filesystem server',
});
// Helper: Convert JSON schema to Zod schema
function jsonSchemaToZod(schema) {
    if (schema.type === 'object') {
        const shape = {};
        if (schema.properties) {
            for (const [key, value] of Object.entries(schema.properties)) {
                const prop = value;
                let zodType;
                const propAny = prop;
                if (propAny.type === 'string')
                    zodType = z.string();
                else if (propAny.type === 'boolean')
                    zodType = z.boolean();
                else if (propAny.type === 'number')
                    zodType = z.number();
                else if (propAny.type === 'array')
                    zodType = z.array(z.any());
                else if (propAny.type === 'object')
                    zodType = jsonSchemaToZod(propAny);
                else
                    zodType = z.any();
                if (!schema.required || !schema.required.includes(key))
                    zodType = zodType.optional();
                shape[key] = zodType;
            }
        }
        return z.object(shape);
    }
    return z.any();
}
// Register tools
for (const tool of toolRegistry) {
    mcp.addTool({
        name: tool.name,
        description: tool.description,
        parameters: jsonSchemaToZod(tool.inputSchema),
        execute: async (params) => {
            const result = await tool.handler(params);
            // FastMCP expects a string for text, or a valid content object
            if (result.content && result.content.length === 1 && result.content[0].type === 'text') {
                return result.content[0].text;
            }
            // If result.content is an array, map to FastMCP's expected format
            if (result.content && Array.isArray(result.content)) {
                return {
                    content: result.content.map((item) => {
                        if (item.type === 'text') {
                            return {
                                type: 'text',
                                text: item.text
                            };
                        }
                        return item;
                    })
                };
            }
            return '';
        }
    });
}
// --- Start Server ---
const port = process.env.MCP_PORT ? parseInt(process.env.MCP_PORT, 10) : 3000;
if (process.env.MCP_HTTP === '1') {
    mcp.start({
        transportType: 'httpStream',
        httpStream: {
            port,
            host: '0.0.0.0',
            endpoint: '/sse'
        }
    }).then(() => {
        console.error(`FastMCP HTTP Server running on http://localhost:${port}`);
        console.error(`Endpoints:`);
        console.error(`  - GET  http://localhost:${port}/sse (Server-Sent Events)`);
        console.error(`  - POST http://localhost:${port}/message (JSON-RPC)`);
    }).catch((error) => {
        console.error('Failed to start FastMCP server:', error);
        process.exit(1);
    });
}
else {
    mcp.start({
        transportType: 'stdio'
    }).catch((error) => {
        console.error('Failed to start FastMCP server:', error);
        process.exit(1);
    });
}
