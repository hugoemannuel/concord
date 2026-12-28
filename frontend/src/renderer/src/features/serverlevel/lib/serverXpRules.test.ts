import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  PRESENCE_PEOPLE,
  SERVER_XP_RULES,
  serverXpToNextLevel,
  SERVER_XP_EXCLUSIONS,
  serverLevelCost,
  sourceLabel,
  xpText,
  limitText
} from './serverXpRules'

// O texto que explica o XP sai destes números: se a regra mudar só no Go ou no SQL, quebra aqui.
const BACKEND = new URL('../../../../../../../backend/', import.meta.url)
const read = (file: string): string => readFileSync(new URL(file, BACKEND), 'utf8')

/** As migrations em ordem, lidas uma vez só (são centenas). */
const MIGRATIONS = readdirSync(new URL('migrations/', BACKEND))
  .filter((f) => f.endsWith('.up.sql'))
  .sort()
  .map((f) => read(`migrations/${f}`))

/** A definição em vigor de uma função SQL: a da última migration que a cria. */
function sqlFunction(name: string): string {
  const create = new RegExp(`CREATE (OR REPLACE )?FUNCTION ${name}\\(`)
  const sql = MIGRATIONS.findLast((m) => create.test(m)) ?? ''
  const start = sql.search(create)
  return sql.slice(start, sql.indexOf('LANGUAGE', start))
}

const rule = (source: string): (typeof SERVER_XP_RULES)[number] | undefined =>
  SERVER_XP_RULES.find((r) => r.source === source)

describe('regras do XP do servidor iguais às do backend', () => {
  it('as mesmas fontes, na mesma ordem (serverlevel/sources.go)', () => {
    const go = read('internal/serverlevel/sources.go')
    const values = Array.from(go.matchAll(/^\s*Source\w+\s*= "(\w+)"/gm), (m) => m[1])
    expect(SERVER_XP_RULES.map((r) => r.source)).toEqual(values)
  })

  it('o limite por pessoa e por dia de cada fonte (server_level_cap)', () => {
    const caps = Object.fromEntries(
      Array.from(sqlFunction('server_level_cap').matchAll(/WHEN '(\w+)' THEN (\d+)/g), (m) => [
        m[1],
        Number(m[2])
      ])
    )
    expect(Object.fromEntries(SERVER_XP_RULES.map((r) => [r.source, r.dailyLimit]))).toEqual(caps)
  })

  it('quanto rende cada coisa contada pelo banco', () => {
    expect(sqlFunction('server_level_count_message')).toContain(
      `'mensagens', ${rule('mensagens')?.xp})`
    )
    expect(rule('figurinhas')?.xp).toBe(rule('sons')?.xp)
    expect(sqlFunction('server_level_count_upload')).toContain(
      `TG_ARGV[0], ${rule('figurinhas')?.xp})`
    )
    expect(read('internal/serverlevel/repository.go')).toContain(
      `server_level_add(server_id, user_id, $1, ${rule('membros')?.xp})`
    )
  })

  it('quanto rende cada minuto (serverlevel/sources.go)', () => {
    const go = read('internal/serverlevel/sources.go')
    const perMinute = Array.from(go.matchAll(/^\s*Source\w+:\s+(\d+),/gm), (m) => Number(m[1]))
    expect(SERVER_XP_RULES.filter((r) => r.per === 'minuto').map((r) => r.xp)).toEqual(perMinute)
    expect(go).toContain(`const presenceMin = ${PRESENCE_PEOPLE}`)
  })

  it('figurinha e som contam ao entrar no servidor, não ao usar no chat', () => {
    const sql = read('migrations/000150_server_levels.up.sql')
    expect(sql).toMatch(/AFTER INSERT ON server_stickers\s+FOR EACH ROW EXECUTE/)
    expect(sql).toMatch(/AFTER INSERT ON soundboard_sounds\s+FOR EACH ROW EXECUTE/)
  })

  it('conta toda pessoa com conta: só bot e visitante ficam de fora (server_level_real)', () => {
    const real = sqlFunction('server_level_real')
    expect(real).toContain('NOT u.is_bot')
    expect(real).toContain('NOT u.is_guest')
    expect(real).not.toContain('email_verified_at')
    expect(real).not.toContain('created_at')
  })

  it('os prazos do que não conta (triggers das mensagens, figurinhas e sons)', () => {
    const triggers = read('migrations/000150_server_levels.up.sql')
    const undo = (name: string): string | undefined =>
      new RegExp(`CREATE TRIGGER ${name}[^;]*INTERVAL '([^']+)'`).exec(triggers)?.[1]
    expect(undo('messages_server_level_uncount')).toBe('2 minutes')
    expect(undo('server_stickers_level_uncount')).toBe('24 hours')
    expect(undo('soundboard_sounds_level_uncount')).toBe('24 hours')
    expect(sqlFunction('server_level_count_message')).toContain('NOT badge_message_repeats(NEW)')
    expect(sqlFunction('badge_message_previous')).toContain("INTERVAL '1 hour'")
    const text = SERVER_XP_EXCLUSIONS.join('\n')
    for (const limit of ['menos de 1 hora', 'até 2 minutos', 'até 24 horas', '10 minutos sem falar'])
      expect(text).toContain(limit)
  })

  it('o custo de cada nível (serverlevel/curve.go)', () => {
    const step = Number(/const xpStep = (\d+)/.exec(read('internal/serverlevel/curve.go'))?.[1])
    for (const level of [1, 3, 10]) expect(serverXpToNextLevel(level)).toBe(step * level ** 2)
  })
})

describe('serverLevelCost', () => {
  it('este nível e o seguinte, com ponto no milhar', () => {
    expect(serverLevelCost(3)).toBe(
      'Cada nível pede mais XP: do 3 para o 4 são 2.250, do 4 para o 5 são 4.000.'
    )
  })
})

describe('textos das fontes', () => {
  it('o nome de cada fonte; desconhecida aparece crua', () => {
    expect(sourceLabel('figurinhas')).toBe('Figurinhas adicionadas')
    expect(sourceLabel('nova')).toBe('nova')
  })

  it('quanto rende e o limite', () => {
    const text = SERVER_XP_RULES.map((r) => [r.label, xpText(r), limitText(r)])
    expect(text).toEqual([
      ['Membros novos', '50 cada', '1 vez só'],
      ['Mensagens', '2 cada', '100'],
      ['Figurinhas adicionadas', '10 cada', '50'],
      ['Sons adicionados', '10 cada', '50'],
      ['Tempo em call', '1 por min', '120'],
      ['Lives transmitidas', '1 por min', '60'],
      ['Lives assistidas', '1 por min', '60'],
      ['Call com 3 ou mais', '1 por min', '60']
    ])
  })
})
