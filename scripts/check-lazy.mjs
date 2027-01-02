// Catraca de lazy loading (docs/ai/exemplos/lazy-loading.md): nos arquivos do
// renderer tocados pelo diff, nenhuma regra pode sair com mais ocorrências do
// que entrou (somando os arquivos tocados; arquivo novo entra com zero).
//
//   node scripts/check-lazy.mjs               # diff contra origin/develop (ou origin/main)
//   node scripts/check-lazy.mjs --base HEAD~3
//   node scripts/check-lazy.mjs --all         # inventário do renderer inteiro (não falha)
//
// Linha liberada de propósito: `// lazy-allow: <motivo>` nela ou na de cima.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { changedLines, defaultBase, renames } from './lib/diff.mjs'
import { ROOT } from './lib/run.mjs'

const require = createRequire(path.join(ROOT, 'frontend/package.json'))
const ts = require('typescript')

const RENDERER = 'frontend/src/renderer/src/'
const ROUTER_FILE = RENDERER + 'app/router.tsx'

export const RULES = {
  'rota-estatica': 'rota secundária importada de forma estática em app/router.tsx: use React.lazy + LazyRoute',
  'inline-estatico': "asset pesado importado com ?inline estático: use import('...?inline') dinâmico"
}

const CRITICAL_PAGES = new Set([
  'Home',
  'Friends',
  'ServerView',
  'DmChat',
  'GroupChat',
  'Login',
  'Register'
])

const ROUTE_PAGE_RE = /features\/[^/]+\/pages\/([^/.?#]+)/
const HEAVY_INLINE_RE = /\.(?:wasm|tflite|mp3|wav|ogg|mp4|webm)\?(?:[^#]*&)?inline(?:&|$)/i
const ALLOW_COMMENT = /lazy-allow:\s*\S/

/** Arquivo de código do renderer (sem testes e declarações). */
export const isLazyFile = (file) =>
  file.startsWith(RENDERER) && /\.tsx?$/.test(file) && !/\.(test\.tsx?|d\.ts)$/.test(file)

function isTypeOnlyImport(node) {
  const clause = node.importClause
  if (!clause) return false
  if (clause.isTypeOnly) return true
  const bindings = clause.namedBindings
  const allTypes = bindings && ts.isNamedImports(bindings) && bindings.elements.every((el) => el.isTypeOnly)
  return !clause.name && Boolean(allTypes && bindings.elements.length)
}

function staticImportRules(specifier, file) {
  const found = []
  if (file === ROUTER_FILE) {
    const match = ROUTE_PAGE_RE.exec(specifier)
    if (match && !CRITICAL_PAGES.has(match[1])) found.push('rota-estatica')
  }
  if (HEAVY_INLINE_RE.test(specifier)) found.push('inline-estatico')
  return found
}

/** Achados de lazy loading num arquivo: [{ rule, line }]. */
export function scanLazy(text, file) {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind)
  const lines = text.split('\n')
  const isAllowed = (line) =>
    ALLOW_COMMENT.test(lines[line - 1] ?? '') || ALLOW_COMMENT.test(lines[line - 2] ?? '')
  return source.statements
    .filter((node) => ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && !isTypeOnlyImport(node))
    .flatMap((node) => {
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
      if (isAllowed(line)) return []
      return staticImportRules(node.moduleSpecifier.text, file).map((rule) => ({ rule, line }))
    })
}

const countBy = (violations) =>
  violations.reduce((acc, v) => ({ ...acc, [v.rule]: (acc[v.rule] ?? 0) + 1 }), {})

function sumCounts(items, pick) {
  return items.reduce((acc, item) => {
    for (const [rule, n] of Object.entries(pick(item))) acc[rule] = (acc[rule] ?? 0) + n
    return acc
  }, {})
}

function formatRuleError(rule, before, after, scanned) {
  const where = scanned
    .map((f) => ({ ...f, lines: f.now.filter((v) => v.rule === rule).map((v) => v.line) }))
    .filter((f) => f.lines.length > (f.was[rule] ?? 0))
    .map((f) => `${f.file} (linha ${f.lines.join(', ')})`)
  return `${rule}: ${before} → ${after}. ${RULES[rule]}\n      ${where.join('\n      ')}`
}

/**
 * Catraca do diff: por regra, o total nos arquivos tocados não pode subir.
 * entries: [{ file, before (null = arquivo novo), after }].
 */
export function ratchetErrors(entries) {
  const scanned = entries.map(({ file, before, after }) => ({
    file,
    was: countBy(before === null ? [] : scanLazy(before, file)),
    now: scanLazy(after, file)
  }))
  const was = sumCounts(scanned, (f) => f.was)
  const now = sumCounts(scanned, (f) => countBy(f.now))
  return Object.keys(RULES)
    .filter((rule) => (now[rule] ?? 0) > (was[rule] ?? 0))
    .map((rule) => formatRuleError(rule, was[rule] ?? 0, now[rule], scanned))
}

const git = (args) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] })

function textAt(ref, file) {
  try {
    return git(['show', `${ref}:${file}`])
  } catch {
    return null // não existia na base
  }
}

function inventory() {
  const files = git(['ls-files', RENDERER]).split('\n').filter(isLazyFile)
  const totals = countBy(files.flatMap((f) => scanLazy(readFileSync(path.join(ROOT, f), 'utf8'), f)))
  console.log('Ocorrências no renderer (meta: zero):')
  for (const rule of Object.keys(RULES)) console.log(`  ${rule.padEnd(16)} ${totals[rule] ?? 0}`)
}

function main() {
  const args = process.argv.slice(2)
  process.chdir(ROOT)
  if (args.includes('--all')) return inventory()
  const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : defaultBase()
  const mergeBase = git(['merge-base', base, 'HEAD']).trim()
  const moved = renames(base)
  const errors = ratchetErrors(
    Object.keys(changedLines(base))
      .filter((f) => isLazyFile(f) && existsSync(path.join(ROOT, f)))
      .map((f) => ({ file: f, before: textAt(mergeBase, moved[f] ?? f), after: readFileSync(path.join(ROOT, f), 'utf8') }))
  )
  if (errors.length) {
    console.error(`❌ Lazy loading: ${errors.length} regra(s) pioraram (docs/ai/exemplos/lazy-loading.md)\n` + errors.map((e) => `  - ${e}`).join('\n'))
    process.exit(1)
  }
  console.log('✅ Catraca de lazy loading ok.')
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
