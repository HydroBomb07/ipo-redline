// A small client for Irys's Blackboard MCP server (@iqidis/blackboard-mcp).
// It starts the real published server and talks to it over stdio, so everything
// stored here can be opened by Claude Code, Codex or any other MCP client.
import { spawn } from 'node:child_process';

const SERVER = process.env.BLACKBOARD_MCP ?? 'npx -y @iqidis/blackboard-mcp@0.2.4';

export const openBlackboard = async projectDir => {
  // The command is fixed above or set by the person running it, never taken from a document.
  const child = spawn(SERVER, { cwd: projectDir, shell: true, stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir, BLACKBOARD_MCP_OUTPUT: 'json' } });
  const waiting = new Map();
  let buffer = '', errors = '', id = 0;
  child.stderr.on('data', d => { errors = (errors + d).slice(-2000); });
  child.stdout.on('data', d => {
    buffer += d;
    for (let i; (i = buffer.indexOf('\n')) >= 0;) {
      const line = buffer.slice(0, i).trim();
      buffer = buffer.slice(i + 1);
      if (!line.startsWith('{')) continue;
      const m = JSON.parse(line), w = waiting.get(m.id);
      if (!w) continue;
      waiting.delete(m.id);
      m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result);
    }
  });
  const fail = why => { for (const w of waiting.values()) w.reject(new Error(`${why}\n${errors}`)); waiting.clear(); };
  child.on('error', e => fail(`Blackboard server did not start: ${e.message}`));
  child.on('exit', c => fail(`Blackboard server stopped (code ${c})`));

  const send = msg => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');
  const request = (method, params) => new Promise((resolve, reject) => {
    const n = ++id;
    const timer = setTimeout(() => { waiting.delete(n); reject(new Error(`${method} timed out\n${errors}`)); }, 60_000);
    const done = f => v => { clearTimeout(timer); f(v); };
    waiting.set(n, { resolve: done(resolve), reject: done(reject) });
    send({ id: n, method, params });
  });

  await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'ipo-redline', version: '0.1.0' } });
  send({ method: 'notifications/initialized' });

  return {
    call: async (name, args = {}) => {
      const r = await request('tools/call', { name, arguments: args });
      const text = (r.content ?? []).map(c => c.text ?? '').join('\n');
      if (r.isError) throw new Error(`${name}: ${text}`);
      const data = JSON.parse(text);
      if (data.error) throw new Error(`${name}: ${data.error}`);
      return data;
    },
    close: () => new Promise(done => { child.once('exit', done); child.stdin.end(); }),
  };
};
