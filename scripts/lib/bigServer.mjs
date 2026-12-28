// Contas do medidor de servidor grande (scripts/perf-big-server.mjs): opções, quem
// recebe qual foto, o SQL que enche o servidor e as tabelas de antes e depois.
import { median } from './perfBench.mjs'
import { percentile } from './perfReport.mjs'

export const DEFAULTS = {
  label: 'medicao', repo: '.', db: '', psql: '', photos: '', out: 'perf-big-server.json', profile: '',
  members: 800, 'with-photo': 530, online: 75, reps: 3, cpu: 4, churn: 30, joins: 5, storm: 65
}

/** `--nome valor` sobre os padrões; número continua número. Opção desconhecida é erro de digitação. */
export function parseOptions(argv) {
  const opts = { ...DEFAULTS }
  for (let i = 0; i < argv.length; i += 2) {
    const name = argv[i].replace(/^--/, '')
    if (!(name in DEFAULTS)) throw new Error(`opção desconhecida: ${argv[i]}`)
    opts[name] = typeof DEFAULTS[name] === 'number' ? Number(argv[i + 1]) : argv[i + 1]
    if (Number.isNaN(opts[name])) throw new Error(`${argv[i]} pede um número`)
  }
  return opts
}

// Quanto de cada tamanho de foto (a maioria leve, umas poucas com vários MB), pela faixa que
// começa o nome do arquivo.
const PHOTO_MIX = [['p', 0.7], ['w', 0.1], ['n', 0.1], ['m', 0.085], ['g', 0.01], ['x', 0.005]]

/** A foto da pessoa i de n: a faixa pela posição, e dentro dela uma por vez. */
export function photoFor(i, n, files) {
  const at = (i + 0.5) / n
  let sum = 0
  for (const [prefix, share] of PHOTO_MIX) {
    sum += share
    const own = files.filter((f) => f.startsWith(prefix))
    if (at <= sum && own.length > 0) return own[i % own.length]
  }
  return files[i % files.length]
}

const NAME_EFFECTS = ['fire', 'flow', 'wave', 'glitch', 'sparkle', 'pulse', 'shimmer', 'typewriter', 'glow', 'rainbow']

/** O efeito do nome da pessoa i: uma em cada seis usa um dos animados, uma de cada por vez. */
export const nameEffectFor = (i) => (i % 6 === 1 ? NAME_EFFECTS[Math.floor(i / 6) % NAME_EFFECTS.length] : 'solid')

const quote = (s) => `'${String(s).replaceAll("'", "''")}'`

/** Enche o servidor de contas que nunca entram (as conectadas são cadastradas pela API). */
export function seedSQL({ serverId, people }) {
  const rows = people.map((p) => `(${quote(p.id)}::uuid, ${quote(p.username)}, ${quote(p.name)}, ${p.avatar ? quote(p.avatar) : 'NULL'}, ${p.xp}, ${quote(p.effect)})`)
  return `BEGIN;
CREATE TEMP TABLE gente (id uuid, username text, name text, avatar text, xp bigint, effect text) ON COMMIT DROP;
INSERT INTO gente VALUES ${rows.join(',\n')};
INSERT INTO users (id, username, display_name, email, password_hash, avatar_url, name_effect, name_colors)
SELECT id, username, name, username || '@teste.dev', '!', avatar, effect, '{"#ff5d5d","#62c6ff"}' FROM gente;
INSERT INTO server_members (server_id, user_id, role) SELECT ${quote(serverId)}::uuid, id, 'member' FROM gente ON CONFLICT DO NOTHING;
INSERT INTO user_levels (user_id, xp) SELECT id, xp FROM gente ON CONFLICT DO NOTHING;
COMMIT;`
}

/** Resumo de uma lista de tempos (ms). */
export function latency(values) {
  if (values.length === 0) return { p50: null, p95: null, max: null }
  return { p50: percentile(values, 50), p95: percentile(values, 95), max: Math.max(...values) }
}

/** Mediana de cada número entre as repetições. */
export function medianRun(runs) {
  const keys = [...new Set(runs.flatMap((r) => Object.keys(r)))]
  return Object.fromEntries(keys.map((k) => [k, median(runs.map((r) => r[k]).filter((v) => v !== null && v !== undefined))]))
}

const show = (v) => (v === null || v === undefined ? '—' : v >= 100 ? v.toFixed(0) : v.toFixed(1))
const change = (a, b) => (a && b !== null && b !== undefined ? `${b <= a ? '−' : '+'}${Math.abs(((b - a) / a) * 100).toFixed(0)}%` : '—')

export function formatRun(result) {
  return ['| Medida | Valor |', '|---|---|', ...Object.entries(result.metrics).map(([k, v]) => `| ${k} | ${show(v)} |`)].join('\n')
}

export function formatComparison(before, after) {
  const keys = [...new Set([...Object.keys(before.metrics), ...Object.keys(after.metrics)])]
  const rows = keys.map((k) => `| ${k} | ${show(before.metrics[k])} | ${show(after.metrics[k])} | ${change(before.metrics[k], after.metrics[k])} |`)
  return [`| Medida | ${before.label} | ${after.label} | Diferença |`, '|---|---|---|---|', ...rows].join('\n')
}
