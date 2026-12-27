// Os tipos do SDK: os campos existem na API, e os exemplos passam no TypeScript com eles.
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import * as sdk from './salinha.js'

const here = import.meta.dirname
const types = readFileSync(path.join(here, 'salinha.d.ts'), 'utf8').replaceAll('\r\n', '\n')
const { schemas } = JSON.parse(readFileSync(path.join(here, 'openapi.json'), 'utf8')).components

/** Os campos do primeiro nível de uma interface. */
function fieldsOf(name) {
  const body = new RegExp(`export interface ${name}\\b[^{]*\\{\\n([\\s\\S]*?)\\n\\}`).exec(types)?.[1]
  assert.ok(body, `não achei a interface ${name}`)
  return [...body.matchAll(/^ {2}'?([\w.]+)'?\??:/gm)].map((m) => m[1])
}

test('todo campo dos tipos existe na API', () => {
  const pairs = {
    User: 'Autor', Embed: 'NovoEmbed', Button: 'NovoBotao', Select: 'NovaLista', Row: 'NovaLinha', Message: 'Mensagem', Attachment: 'Anexo', Member: 'Membro',
    Channel: 'Canal', Role: 'Cargo', Server: 'Servidor', BotServer: 'ServidorDoBot', BotProfile: 'Bot', CommandOption: ['NovoComando', 'options'], Events: 'Eventos'
  }
  for (const [name, target] of Object.entries(pairs)) {
    const properties = Array.isArray(target) ? schemas[target[0]].properties[target[1]].items.properties : schemas[target].properties
    for (const field of fieldsOf(name)) assert.ok(field in properties, `${name}.${field} não existe na API (${target})`)
  }
  assert.deepEqual(fieldsOf('Events').sort(), Object.keys(schemas.Eventos.properties).sort(), 'falta evento nos tipos')
})

test('tudo que o SDK exporta tem tipo', () => {
  for (const name of Object.keys(sdk)) assert.match(types, new RegExp(`export (class|const|function) ${name}\\b`))
  const methods = Object.getOwnPropertyNames(sdk.Bot.prototype).filter((m) => m !== 'constructor')
  for (const name of methods) assert.match(types, new RegExp(`^ {2}${name}[<(]`, 'm'), `falta Bot.${name}`)
})

const typescript = path.join(here, '../../frontend/node_modules/typescript')

test('os exemplos passam no TypeScript', { skip: !existsSync(typescript) && 'rode yarn em frontend/' }, () => {
  const ts = createRequire(import.meta.url)(typescript)
  const dir = mkdtempSync(path.join(tmpdir(), 'salinha-tipos-'))
  try {
    cpSync(path.join(here, 'exemplos'), dir, { recursive: true })
    for (const file of ['salinha.js', 'salinha.d.ts']) cpSync(path.join(here, file), path.join(dir, file))
    writeFileSync(path.join(dir, 'node.d.ts'), 'declare module "node:fs" { export function readFileSync(p: string, e: string): string; export function existsSync(p: string): boolean; export function renameSync(a: string, b: string): void; export function writeFileSync(p: string, d: string): void }\ndeclare module "node:http" { export function createServer(fn: (req: any, res: any) => unknown): { listen(port: number, fn: () => void): void } }\ndeclare const process: { env: Record<string, string | undefined> }\ndeclare const Buffer: any\n')
    const files = readdirSync(dir).filter((f) => f.endsWith('.mjs') || f === 'node.d.ts').map((f) => path.join(dir, f))
    const program = ts.createProgram(files, {
      allowJs: true, checkJs: true, noEmit: true, strict: false, target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext,
      lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], skipLibCheck: true
    })
    const problems = ts.getPreEmitDiagnostics(program).map((d) => {
      const at = d.file?.getLineAndCharacterOfPosition(d.start)
      return `${path.basename(d.file?.fileName ?? '')}:${at ? at.line + 1 : 0} ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`
    })
    assert.deepEqual(problems, [])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
