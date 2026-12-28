import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { spawn } from 'node:child_process';
import path from 'node:path';

function invokeFlaskAssistantEngine(bodyText: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const scriptPath = path.resolve(process.cwd(), 'backend_flask/assistant_cli.py');
    const child = spawn('python3', [scriptPath], {
      env: process.env,
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(stderr || `Assistant process exited with code ${code}`));
      } else {
        resolve(stdout);
      }
    });
    child.stdin.write(bodyText);
    child.stdin.end();
  });
}

function backendApiMiddlewarePlugin(): Plugin {
  return {
    name: 'jeevan-path-backend-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          next();
          return;
        }

        // Route /api/assistant/* to the Python Flask assistant engine
        if (req.url.startsWith('/api/assistant/')) {
          if (req.url.startsWith('/api/assistant/health')) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                status: 'ok',
                service: 'jeevan-path-flask-assistant',
                geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
              })
            );
            return;
          }

          if (req.method === 'POST' && req.url.startsWith('/api/assistant/chat')) {
            let raw = '';
            req.on('data', (chunk) => {
              raw += String(chunk);
            });
            req.on('end', async () => {
              try {
                const out = await invokeFlaskAssistantEngine(raw);
                const parsed = JSON.parse(out) as Record<string, unknown>;
                const statusCode = Number(parsed.statusCode || 200);
                delete parsed.statusCode;
                res.statusCode = statusCode;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify(parsed));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(
                  JSON.stringify({
                    error:
                      err instanceof Error
                        ? err.message
                        : 'Assistant backend unavailable',
                  })
                );
              }
            });
            return;
          }
        }

        // Route all other /api/* endpoints to the SQLite API handler
        try {
          const { handleApiRequest } = await import('./server/apiHandler.mjs');
          await handleApiRequest(req, res);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'API middleware error',
            })
          );
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load all .env variables (including server-only GEMINI_API_KEY & FIREBASE_*) into process.env
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }

  return {
    plugins: [react(), backendApiMiddlewarePlugin()],
    server: {
      port: 5173,
      host: '127.0.0.1',
    },
  };
});
