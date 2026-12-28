import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const { handleApiRequest } = await import('./apiHandler.mjs');

const PORT = Number(process.env.API_PORT || 4000);
const HOST = '127.0.0.1';

const server = http.createServer((req, res) => {
  handleApiRequest(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`JEEVAN PATH AI API listening on http://${HOST}:${PORT}`);
});
