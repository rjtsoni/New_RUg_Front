import { spawn, spawnSync } from 'node:child_process';
import { createServer as createProbe } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const preferredPort = Number(process.env.PORT || 3000);
const env = {
  ...process.env,
  SITE_URL: 'https://basic-darkgray-woodcock-69.hostingersite.com/',
  VITE_API_URL: 'http://localhost:4000'
};
const viteCli = path.join(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const build = spawnSync(process.execPath, [viteCli, 'build'], { cwd: projectRoot, env, stdio: 'inherit' });
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);

const available = port => new Promise(resolve => {
  const probe = createProbe();
  probe.once('error', () => resolve(false));
  probe.listen(port, '0.0.0.0', () => probe.close(() => resolve(true)));
});
let port = preferredPort;
while (port < preferredPort + 20 && !(await available(port))) port += 1;
if (!(await available(port))) {
  console.error(`No free port found between ${preferredPort} and ${preferredPort + 19}.`);
  process.exit(1);
}
env.PORT = String(port);
if (port !== preferredPort) console.log(`Port ${preferredPort} is busy; using http://localhost:${port}/ instead.`);

const server = spawn(process.execPath, ['server.js'], { cwd: projectRoot, env, stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
server.on('error', error => { console.error('Could not start production preview:', error.message); process.exitCode = 1; });
server.on('exit', (code, signal) => { process.exitCode = signal ? 1 : (code ?? 0); });

