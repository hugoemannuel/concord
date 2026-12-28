// Sobe um backend de verdade para um teste: compila, escolhe uma porta livre, usa o
// Postgres de TEST_DATABASE_URL e apaga tudo que gravou em disco ao terminar.
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { GO, ROOT } from './run.mjs'

const START_MS = 30_000

export async function freePort() {
  const server = createServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  await new Promise((resolve) => server.close(resolve))
  return port
}

/** { origin, readLog, dir, stop }: dir é uma pasta temporária do teste; root, o checkout a subir. */
export async function startBackend(databaseUrl, env = {}, root = ROOT) {
  const dir = mkdtempSync(path.join(tmpdir(), 'salinha-dev-'))
  const cwd = path.join(root, 'backend')
  const binary = path.join(dir, process.platform === 'win32' ? 'servidor.exe' : 'servidor')
  const built = spawnSync(GO, ['build', '-o', binary, './cmd'], { cwd, encoding: 'utf8' })
  if (built.status !== 0) throw new Error(`go build falhou:\n${built.stderr}`)
  const port = await freePort()
  const origin = `http://127.0.0.1:${port}`
  let log = ''
  const child = spawn(binary, [], {
    cwd,
    env: {
      // Só o necessário: uma chave do ambiente de quem roda não pode ligar um serviço de fora.
      PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: dir, DATABASE_URL: databaseUrl, HOST: '127.0.0.1', PORT: String(port), GIN_MODE: 'release',
      JWT_SECRET: 'so-para-teste-so-para-teste-so-para-teste', LIVEKIT_API_KEY: 'teste', LIVEKIT_API_SECRET: 'so-para-teste-so-para-teste-so-para-teste', UPLOADS_DIR: path.join(dir, 'uploads'), ...env
    }
  })
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { log += chunk })
  const exited = new Promise((resolve) => child.once('exit', resolve))
  const stop = async () => {
    child.kill('SIGTERM')
    await exited
    rmSync(dir, { recursive: true, force: true })
  }
  const deadline = Date.now() + START_MS
  while (!(await fetch(`${origin}/healthz`).then((r) => r.ok, () => false))) {
    if (child.exitCode !== null || Date.now() > deadline) {
      await stop()
      throw new Error(`o backend não subiu:\n${log.slice(-2000)}`)
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  return { origin, dir, readLog: () => log, stop }
}
