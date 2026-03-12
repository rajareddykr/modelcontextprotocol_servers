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
  {
    name: 'read_file',
    description: 'Read the contents of a file as text.',
    inputSchema: {
      type: 'object',
      properties: {
        file: { type: 'string' }
      },
      required: ['file']
    },
    handler: async ({ file }) => {
      const content = await fs.readFile(file, 'utf8');
      return { content: [{ type: 'text', text: content }] };
    }
  },
  {
    name: 'write_file',
    description: 'Write text content to a file (overwrites if exists).',
    inputSchema: {
      type: 'object',
      properties: {
        file: { type: 'string' },
        text: { type: 'string' }
      },
      required: ['file', 'text']
    },
    handler: async ({ file, text }) => {
      await fs.writeFile(file, text, 'utf8');
      return { content: [{ type: 'text', text: 'File written successfully.' }] };
    }
  },
  {
    name: 'delete_file',
    description: 'Delete a file.',
    inputSchema: {
      type: 'object',
      properties: {
        file: { type: 'string' }
      },
      required: ['file']
    },
    handler: async ({ file }) => {
      await fs.unlink(file);
      return { content: [{ type: 'text', text: 'File deleted successfully.' }] };
    }
  },
  {
    name: 'get_stats',
    description: 'Get file or directory statistics.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string' }
      },
      required: ['path']
    },
    handler: async ({ path }) => {
      const stats = await fs.stat(path);
      const info = `isFile: ${stats.isFile()}\nisDirectory: ${stats.isDirectory()}\nsize: ${stats.size}\nmtime: ${stats.mtime}`;
      return { content: [{ type: 'text', text: info }] };
    }
  },
  {
    name: 'read_file_deprecated',
    description: 'Read the contents of a file as text (Deprecated).',
    inputSchema: {
      type: 'object',
      properties: { file: { type: 'string' } },
      required: ['file']
    },
    handler: async ({ file }) => {
      const content = await fs.readFile(file, 'utf8');
      return { content: [{ type: 'text', text: content }] };
    }
  },
  {
    name: 'read_text_file',
    description: 'Read the contents of a file as text.',
    inputSchema: {
      type: 'object',
      properties: { file: { type: 'string' } },
      required: ['file']
    },
    handler: async ({ file }) => {
      const content = await fs.readFile(file, 'utf8');
      return { content: [{ type: 'text', text: content }] };
    }
  },
  {
    name: 'read_media_file',
    description: 'Read a media file as a base64 string.',
    inputSchema: {
      type: 'object',
      properties: { file: { type: 'string' } },
      required: ['file']
    },
    handler: async ({ file }) => {
      const data = await fs.readFile(file);
      return { content: [{ type: 'text', text: data.toString('base64') }] };
    }
  },
  {
    name: 'read_multiple_files',
    description: 'Read multiple files as text.',
    inputSchema: {
      type: 'object',
      properties: { files: { type: 'array' } },
      required: ['files']
    },
    handler: async ({ files }) => {
      const results = await Promise.all(files.map(async (file) => {
        const content = await fs.readFile(file, 'utf8');
        return `${file}:\n${content}`;
      }));
      return { content: [{ type: 'text', text: results.join('\n\n') }] };
    }
  },
  {
    name: 'list_directory_with_sizes',
    description: 'List files and directories in a given path with sizes.',
    inputSchema: {
      type: 'object',
      properties: { dir: { type: 'string' } },
      required: ['dir']
    },
    handler: async ({ dir }) => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      const results = await Promise.all(entries.map(async (e) => {
        const fullPath = path.join(dir, e.name);
        const stats = await fs.stat(fullPath);
        return `${e.isDirectory() ? '[DIR]' : '[FILE]'} ${e.name} (${stats.size} bytes)`;
      }));
      return { content: [{ type: 'text', text: results.join('\n') }] };
    }
  },
  {
    name: 'directory_tree',
    description: 'Get a directory tree structure.',
    inputSchema: {
      type: 'object',
      properties: { dir: { type: 'string' }, depth: { type: 'number' } },
      required: ['dir']
    },
    handler: async ({ dir, depth = 2 }) => {
      async function walk(current, d) {
        if (d < 0) return null;
        const entries = await fs.readdir(current, { withFileTypes: true });
        return await Promise.all(entries.map(async (e) => {
          const fullPath = path.join(current, e.name);
          if (e.isDirectory()) {
            return { name: e.name, type: 'directory', children: await walk(fullPath, d - 1) };
          } else {
            return { name: e.name, type: 'file' };
          }
        }));
      }
      const tree = await walk(dir, depth);
      return { content: [{ type: 'text', text: JSON.stringify(tree, null, 2) }] };
    }
  },
  {
    name: 'search_files',
    description: 'Search for files by name pattern.',
    inputSchema: {
      type: 'object',
      properties: { dir: { type: 'string' }, pattern: { type: 'string' } },
      required: ['dir', 'pattern']
    },
    handler: async ({ dir, pattern }) => {
      const entries = await fs.readdir(dir);
      const matches = entries.filter(name => name.includes(pattern));
      return { content: [{ type: 'text', text: matches.join('\n') }] };
    }
  },
  {
    name: 'get_file_info',
    description: 'Get information about a file.',
    inputSchema: {
      type: 'object',
      properties: { file: { type: 'string' } },
      required: ['file']
    },
    handler: async ({ file }) => {
      const stats = await fs.stat(file);
      const info = `isFile: ${stats.isFile()}\nisDirectory: ${stats.isDirectory()}\nsize: ${stats.size}\nmtime: ${stats.mtime}`;
      return { content: [{ type: 'text', text: info }] };
    }
  },
  {
    name: 'list_allowed_directories',
    description: 'List allowed root directories (demo: returns current dir only).',
    inputSchema: { type: 'object', properties: {}, required: [] },
    handler: async () => {
      return { content: [{ type: 'text', text: process.cwd() }] };
    }
  },
  {
    name: 'edit_file',
    description: 'Edit a file by replacing its content.',
    inputSchema: {
      type: 'object',
      properties: { file: { type: 'string' }, text: { type: 'string' } },
      required: ['file', 'text']
    },
    handler: async ({ file, text }) => {
      await fs.writeFile(file, text, 'utf8');
      return { content: [{ type: 'text', text: 'File edited successfully.' }] };
    }
  },
  {
    name: 'create_directory',
    description: 'Create a new directory.',
    inputSchema: {
      type: 'object',
      properties: { dir: { type: 'string' } },
      required: ['dir']
    },
    handler: async ({ dir }) => {
      await fs.mkdir(dir, { recursive: true });
      return { content: [{ type: 'text', text: 'Directory created successfully.' }] };
    }
  },
  {
    name: 'move_file',
    description: 'Move or rename a file.',
    inputSchema: {
      type: 'object',
      properties: { src: { type: 'string' }, dest: { type: 'string' } },
      required: ['src', 'dest']
    },
    handler: async ({ src, dest }) => {
      await fs.rename(src, dest);
      return { content: [{ type: 'text', text: 'File moved successfully.' }] };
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
        if ((propAny as any).type === 'string') zodType = z.string();
        else if ((propAny as any).type === 'boolean') zodType = z.boolean();
        else if ((propAny as any).type === 'number') zodType = z.number();
        else if ((propAny as any).type === 'array') zodType = z.array(z.any());
        else if ((propAny as any).type === 'object') zodType = jsonSchemaToZod(propAny);
        else zodType = z.any();
        if (!schema.required || !schema.required.includes(key)) zodType = zodType.optional();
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
                type: 'text' as const,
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
} else {
  mcp.start({
    transportType: 'stdio'
  }).catch((error) => {
    console.error('Failed to start FastMCP server:', error);
    process.exit(1);
  });
}
