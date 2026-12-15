import { describe, expect, it } from 'vitest'
import type { Palpite } from '../api/palpites'
import {
  blockedMessage,
  canCancel,
  canManage,
  chipActive,
  cleanText,
  currentFor,
  defaultQuestion,
  errorMessage,
  POINTS_NOTE,
  formatPoints,
  hasStakePoints,
  isActive,
  autoGameLabel,
  autoModes,
  HISTORY_RULES,
  historyHint,
  isAutoMode,
  isHistoryMode,
  mergePalpite,
  palpiteFromForm,
  parseStake,
  reconcileList,
  shouldHidePanel,
  stakeError,
  statusText,
  timeLeft,
  totalsText,
  validQuestion,
  windowLabel,
  wonMore
} from './palpites'

const base: Palpite = {
  id: 'p1',
  call_id: 'c1',
  sharer_id: 'mugis',
  opener_id: 'ana',
  question: 'Mugis ganha essa?',
  option_a: 'Ganha',
  option_b: 'Perde',
  mode: 'manual',
  status: 'open',
  winner: '',
  closes_at: '2026-12-03T12:03:00Z',
  created_at: '2026-12-03T12:00:00Z',
  total_a: 0,
  total_b: 0,
  count_a: 0,
  count_b: 0,
  auto: null,
  my: null
}

const p = (over: Partial<Palpite> = {}): Palpite => ({ ...base, ...over })

describe('timeLeft', () => {
  const now = Date.parse('2026-12-03T12:00:46Z')
  it('mm:ss até o prazo', () => {
    expect(timeLeft('2026-12-03T12:03:00Z', now)).toBe('02:14')
    expect(timeLeft('2026-12-03T12:10:46Z', now)).toBe('10:00')
  })
  it('prazo vencido ou ilegível fica em 00:00', () => {
    expect(timeLeft('2026-12-03T12:00:00Z', now)).toBe('00:00')
    expect(timeLeft('lixo', now)).toBe('00:00')
  })
})

describe('statusText', () => {
  it('aberto não tem aviso (a contagem fica à parte)', () => {
    expect(statusText(p())).toBeNull()
  })

  it('travado', () => {
    expect(statusText(p({ status: 'locked' }))).toBe('Palpites fechados. Aguardando o resultado.')
  })

  it('resolvido: quem acertou, quem errou e quem só olhou', () => {
    const won = p({ status: 'resolved', winner: 'a', my: { option: 'a', points: 50, payout: 120 } })
    expect(statusText(won)).toBe('Deu Ganha! Você ganhou 120 pontos.')
    const lost = p({ status: 'resolved', winner: 'b', my: { option: 'a', points: 50, payout: 0 } })
    expect(statusText(lost)).toBe('Deu Perde. Não foi dessa vez.')
    expect(statusText(p({ status: 'resolved', winner: 'b' }))).toBe('Deu Perde.')
  })

  it('acertou mas só o seu lado teve pontos: os pontos voltam (não "ganhou")', () => {
    const alone = p({
      status: 'resolved',
      winner: 'a',
      my: { option: 'a', points: 50, payout: 50 }
    })
    expect(statusText(alone)).toBe('Deu Ganha! Você acertou e seus pontos voltaram.')
  })

  it('wonMore: o prêmio passa do que a pessoa pôs', () => {
    expect(wonMore({ option: 'a', points: 50, payout: 120 })).toBe(true)
    expect(wonMore({ option: 'a', points: 50, payout: 51 })).toBe(true)
    expect(wonMore({ option: 'a', points: 50, payout: 50 })).toBe(false)
    expect(wonMore({ option: 'a', points: 50, payout: 49 })).toBe(false)
  })

  it('ninguém acertou: os pontos voltam', () => {
    const back = p({ status: 'resolved', winner: 'b', my: { option: 'a', points: 50, payout: 50 } })
    expect(statusText(back)).toBe('Deu Perde. Ninguém acertou e seus pontos voltaram.')
  })

  it('cancelado', () => {
    const mine = p({ status: 'cancelled', my: { option: 'a', points: 50, payout: 50 } })
    expect(statusText(mine)).toBe('Palpite cancelado. Seus pontos voltaram.')
    expect(statusText(p({ status: 'cancelled' }))).toBe('Palpite cancelado.')
  })
})

describe('validQuestion', () => {
  it('ok', () => {
    expect(validQuestion('Mugis ganha essa?', 'Ganha', 'Perde')).toBeNull()
  })
  it('vazio', () => {
    expect(validQuestion('  ', 'Ganha', 'Perde')).toBe('Escreva a pergunta.')
    expect(validQuestion('Q?', '', 'Perde')).toBe('Escreva as duas opções.')
  })
  it('tamanho: 80 na pergunta e 30 nas opções', () => {
    expect(validQuestion('a'.repeat(80), 'Ganha', 'Perde')).toBeNull()
    expect(validQuestion('a'.repeat(81), 'Ganha', 'Perde')).toBe(
      'A pergunta pode ter até 80 caracteres.'
    )
    expect(validQuestion('Q?', 'a'.repeat(31), 'Perde')).toBe(
      'Cada opção pode ter até 30 caracteres.'
    )
  })
  it('emoji conta como um caractere', () => {
    expect(validQuestion('\u{1F3C6}'.repeat(80), 'Ganha', 'Perde')).toBeNull()
  })
  it('opções iguais (sem ligar para maiúscula)', () => {
    expect(validQuestion('Q?', 'Ganha', ' ganha ')).toBe('As duas opções precisam ser diferentes.')
  })
  it('caracteres invisíveis não contam como texto', () => {
    expect(validQuestion('​​', 'Ganha', 'Perde')).toBe('Escreva a pergunta.')
    expect(cleanText(' Ga​nha\u0007 ')).toBe('Ganha')
  })
})

describe('stake', () => {
  it('parseStake aceita só inteiro positivo', () => {
    expect(parseStake('100')).toBe(100)
    expect(parseStake(' 1.000 ')).toBe(1000)
    expect(parseStake('')).toBeNull()
    expect(parseStake('10,5')).toBeNull()
    expect(parseStake('-3')).toBeNull()
    expect(parseStake('0')).toBeNull()
  })

  it('stakeError: só o mínimo e o saldo (sem máximo por palpite)', () => {
    const limits = { min: 5, balanceCents: 86000 }
    expect(stakeError(5, limits)).toBeNull()
    expect(stakeError(860, limits)).toBeNull()
    expect(stakeError(4, limits)).toBe('O mínimo é 5 pontos por palpite.')
    expect(stakeError(null, limits)).toBe('Use um número inteiro de pontos.')
    expect(stakeError(861, limits)).toBe('Você não tem pontos suficientes.')
    // Saldo com fração (cripto parcial): 10,50 cobre 10, não 11.
    expect(stakeError(10, { ...limits, balanceCents: 1050 })).toBeNull()
    expect(stakeError(11, { ...limits, balanceCents: 1050 })).toBe(
      'Você não tem pontos suficientes.'
    )
    // Saldo negativo não cobre nada.
    expect(stakeError(5, { ...limits, balanceCents: -100 })).toBe(
      'Você não tem pontos suficientes.'
    )
  })

  it('stakeError nunca fala de máximo', () => {
    expect(stakeError(100000, { min: 5, balanceCents: 1e9 })).toBeNull()
  })
})

describe('palpiteFromForm', () => {
  const form = {
    question: ' Ganha?​ ',
    a: 'Sim ',
    b: ' Não',
    mode: 'lol' as const,
    windowSeconds: 60
  }

  it('textos limpos, a janela e o modo LoL quando dá', () => {
    expect(palpiteFromForm(form, ['lol'])).toEqual({
      problem: null,
      input: {
        question: 'Ganha?',
        option_a: 'Sim',
        option_b: 'Não',
        mode: 'lol',
        window_seconds: 60
      }
    })
  })

  it('sem o modo LoL disponível, vai manual', () => {
    expect(palpiteFromForm(form, []).input?.mode).toBe('manual')
    expect(palpiteFromForm(form, ['tft']).input?.mode).toBe('manual')
  })

  it('o modo TFT vai quando dá', () => {
    expect(palpiteFromForm({ ...form, mode: 'tft' }, ['lol', 'tft']).input?.mode).toBe('tft')
    expect(palpiteFromForm({ ...form, mode: 'tft' }, ['lol']).input?.mode).toBe('manual')
  })

  it('manual vale sempre', () => {
    expect(palpiteFromForm({ ...form, mode: 'manual' }, []).input?.mode).toBe('manual')
  })

  it('com erro, o motivo e nada para enviar', () => {
    expect(palpiteFromForm({ ...form, b: 'sim' }, ['lol'])).toEqual({
      problem: 'As duas opções precisam ser diferentes.',
      input: null
    })
  })
})

describe('lista', () => {
  it('chipActive: há palpite aberto ou travado na live', () => {
    expect(chipActive(undefined, 'mugis')).toBe(false)
    expect(chipActive([p()], 'mugis')).toBe(true)
    expect(chipActive([p({ status: 'locked' })], 'mugis')).toBe(true)
    expect(chipActive([p({ status: 'resolved' })], 'mugis')).toBe(false)
    expect(chipActive([p()], 'outra')).toBe(false)
  })

  it('currentFor: o ativo da live; senão o mais recente dela', () => {
    const old = p({ id: 'old', status: 'resolved', created_at: '2026-12-03T11:00:00Z' })
    const newer = p({ id: 'new', status: 'cancelled', created_at: '2026-12-03T11:30:00Z' })
    const active = p({ id: 'act', created_at: '2026-12-03T10:00:00Z' })
    const other = p({ id: 'x', sharer_id: 'bia', created_at: '2026-12-03T12:30:00Z' })
    expect(currentFor([old, newer, other], 'mugis')?.id).toBe('new')
    expect(currentFor([old, active, newer], 'mugis')?.id).toBe('act')
    expect(currentFor([other], 'mugis')).toBeNull()
  })

  it('mergePalpite: troca pelo id e guarda o "my" quando o evento vem sem ele', () => {
    const mine = p({ my: { option: 'a', points: 50, payout: 0 } })
    const update = p({ total_a: 300, my: null })
    const merged = mergePalpite([mine], update)
    expect(merged).toHaveLength(1)
    expect(merged[0].total_a).toBe(300)
    expect(merged[0].my).toEqual({ option: 'a', points: 50, payout: 0 })
    expect(mergePalpite([], update)).toEqual([update])
  })

  it('mergePalpite: o "my" novo ganha do antigo', () => {
    const mine = p({ my: { option: 'a', points: 50, payout: 0 } })
    const fresh = p({ my: { option: 'a', points: 80, payout: 0 } })
    expect(mergePalpite([mine], fresh)[0].my?.points).toBe(80)
  })

  it('isActive', () => {
    expect(isActive(p())).toBe(true)
    expect(isActive(p({ status: 'locked' }))).toBe(true)
    expect(isActive(p({ status: 'resolved' }))).toBe(false)
  })

  it('canManage: quem abriu ou quem transmite', () => {
    expect(canManage(p(), 'ana')).toBe(true)
    expect(canManage(p(), 'mugis')).toBe(true)
    expect(canManage(p(), 'bia')).toBe(false)
    expect(canManage(p(), undefined)).toBe(false)
  })

  it('canCancel: quem abriu, quem transmite ou quem modera a call', () => {
    expect(canCancel(p(), 'ana', false)).toBe(true)
    expect(canCancel(p(), 'bia', false)).toBe(false)
    expect(canCancel(p(), 'bia', true)).toBe(true)
    expect(canCancel(p(), undefined, true)).toBe(false)
  })

  it('canCancel no LoL: com a partida achada, só quem modera', () => {
    const lol = (state: 'waiting' | 'in_game'): Palpite =>
      p({ mode: 'lol', auto: { riot_id: 'Mugis#BR1', state } })
    expect(canCancel(lol('waiting'), 'ana', false)).toBe(true)
    expect(canCancel(lol('waiting'), 'mugis', false)).toBe(true)
    expect(canCancel(lol('in_game'), 'ana', false)).toBe(false)
    expect(canCancel(lol('in_game'), 'mugis', false)).toBe(false)
    expect(canCancel(lol('in_game'), 'ana', true)).toBe(true)
    expect(canCancel(lol('in_game'), 'bia', true)).toBe(true)
  })

  it('canCancel no TFT: igual ao LoL', () => {
    const tft = (state: 'waiting' | 'in_game'): Palpite =>
      p({ mode: 'tft', auto: { riot_id: 'Mugis#BR1', state } })
    expect(canCancel(tft('waiting'), 'ana', false)).toBe(true)
    expect(canCancel(tft('in_game'), 'ana', false)).toBe(false)
    expect(canCancel(tft('in_game'), 'mugis', false)).toBe(false)
    expect(canCancel(tft('in_game'), 'bia', true)).toBe(true)
  })
})

describe('shouldHidePanel', () => {
  const base = { modalOpen: false, narrow: false, escape: true, focused: true }
  it('do md em diante: só o Esc com o foco no painel', () => {
    expect(shouldHidePanel(base)).toBe(true)
    expect(shouldHidePanel({ ...base, focused: false })).toBe(false)
    expect(shouldHidePanel({ ...base, escape: false })).toBe(false)
  })
  it('tela estreita: tocar fora também; janela por cima: nunca', () => {
    expect(shouldHidePanel({ ...base, narrow: true, escape: false, focused: false })).toBe(true)
    expect(shouldHidePanel({ ...base, narrow: true, modalOpen: true })).toBe(false)
  })
})

describe('reconcileList', () => {
  const now = Date.parse('2026-12-03T12:10:00Z')
  const fresh = p({ id: 'fresh', created_at: '2026-12-03T12:09:00Z' })

  it('a lista do servidor vale: troca o que havia', () => {
    const old = p({ id: 'fresh', total_a: 10 })
    expect(reconcileList([old], [{ ...fresh, total_a: 50 }], now)).toEqual([
      { ...fresh, total_a: 50 }
    ])
  })

  it('encerrado que a lista não traz mais (acabou há mais de 5 min) sai da memória', () => {
    const ended = p({ id: 'ended', status: 'resolved', created_at: '2026-12-03T12:09:30Z' })
    expect(reconcileList([ended], [fresh], now)).toEqual([fresh])
  })

  it('ativo recém-chegado pelo WS durante a leitura fica', () => {
    const arrived = p({ id: 'arrived', created_at: '2026-12-03T12:09:59Z' })
    expect(reconcileList([arrived], [fresh], now)).toEqual([fresh, arrived])
  })

  it('ativo antigo que a lista não traz (encerrou durante a queda) sai', () => {
    const stale = p({ id: 'stale', created_at: '2026-12-03T11:00:00Z' })
    expect(reconcileList([stale], [], now)).toEqual([])
  })
})

describe('hasStakePoints', () => {
  it('precisa de pelo menos o mínimo, pelo saldo exato', () => {
    expect(hasStakePoints({ points: 0, balance_cents: 0, min_stake: 5 })).toBe(false)
    expect(hasStakePoints({ points: 4, balance_cents: 499, min_stake: 5 })).toBe(false)
    expect(hasStakePoints({ points: 5, balance_cents: 500, min_stake: 5 })).toBe(true)
    expect(hasStakePoints({ points: -3, balance_cents: -250, min_stake: 5 })).toBe(false)
  })
  it('servidor antigo (sem balance_cents): pelos pontos', () => {
    expect(hasStakePoints({ points: 9, min_stake: 10 })).toBe(false)
    expect(hasStakePoints({ points: 10, min_stake: 10 })).toBe(true)
  })
})

describe('autoModes', () => {
  it('LoL e TFT só na live de quem está em lol_sharers e tft_sharers da lista', () => {
    const meta = { lol_sharers: ['mugis', 'bia'], tft_sharers: ['mugis'] }
    expect(autoModes(meta, 'mugis')).toEqual(['lol', 'tft'])
    expect(autoModes(meta, 'bia')).toEqual(['lol'])
    expect(autoModes(meta, 'ana')).toEqual([])
    expect(autoModes({ lol_sharers: [], tft_sharers: ['ana'] }, 'ana')).toEqual(['tft'])
    expect(autoModes(undefined, 'mugis')).toEqual([])
  })

  it('servidor antigo sem tft_sharers: só o LoL', () => {
    expect(autoModes({ lol_sharers: ['mugis'] }, 'mugis')).toEqual(['lol'])
  })

  it('CS2 na live de quem está em cs2_sharers', () => {
    expect(autoModes({ dota_sharers: ['mugis'], cs2_sharers: ['mugis'] }, 'mugis')).toEqual([
      'dota',
      'cs2'
    ])
  })

  it('Dota 2 na live de quem está em dota_sharers', () => {
    const meta = { lol_sharers: ['mugis'], tft_sharers: [], dota_sharers: ['mugis', 'bia'] }
    expect(autoModes(meta, 'mugis')).toEqual(['lol', 'dota'])
    expect(autoModes(meta, 'bia')).toEqual(['dota'])
  })
})

describe('isAutoMode e autoGameLabel', () => {
  it('lol, tft e dota são automáticos; manual não', () => {
    expect(isAutoMode('lol')).toBe(true)
    expect(isAutoMode('tft')).toBe(true)
    expect(isAutoMode('dota')).toBe(true)
    expect(isAutoMode('manual')).toBe(false)
  })

  it('dota é por histórico (o resultado sai depois da partida); lol e tft não', () => {
    expect(isHistoryMode('dota')).toBe(true)
    expect(isHistoryMode('cs2')).toBe(true)
    expect(isAutoMode('cs2')).toBe(true)
    expect(autoGameLabel('cs2')).toBe('CS2')
    expect(historyHint('dota')).toBe(HISTORY_RULES)
    expect(historyHint('cs2')).toBe(`${HISTORY_RULES} No CS2, só valem partidas jogadas na FACEIT.`)
    expect(historyHint('lol')).toBeNull()
    expect(isHistoryMode('lol')).toBe(false)
    expect(isHistoryMode('tft')).toBe(false)
    expect(isHistoryMode('manual')).toBe(false)
    expect(HISTORY_RULES).toBe(
      'O resultado sai alguns minutos depois que a partida acaba. A partida precisa começar em até 15 min, e o palpite é cancelado (os pontos voltam) se os palpites ficarem abertos depois do 5º minuto de jogo.'
    )
  })

  it('o nome do jogo de cada modo automático', () => {
    expect(autoGameLabel('lol')).toBe('LoL')
    expect(autoGameLabel('tft')).toBe('TFT')
  })
})

describe('textos', () => {
  it('formatPoints e totais', () => {
    expect(formatPoints(1240)).toBe('1.240')
    expect(totalsText(1240, 4)).toBe('1.240 pts · 4 pessoas')
    expect(totalsText(10, 1)).toBe('10 pts · 1 pessoa')
    expect(totalsText(0, 0)).toBe('0 pts · 0 pessoas')
  })

  it('janela e pergunta padrão', () => {
    expect(windowLabel(60)).toBe('1 min')
    expect(windowLabel(180)).toBe('3 min')
    expect(defaultQuestion('Mugis')).toBe('Mugis ganha essa?')
    expect([...defaultQuestion('a'.repeat(100))].length).toBeLessThanOrEqual(80)
  })

  it('errorMessage pelo código, com o genérico de reserva', () => {
    expect(errorMessage('game_too_old')).toBe(
      'A partida já está adiantada. Abra o próximo palpite no começo do jogo.'
    )
    expect(errorMessage('insufficient_points')).toBe('Você não tem pontos suficientes.')
    expect(errorMessage('stake_limit')).toBe('O mínimo é 5 pontos por palpite.')
  })

  it('o aviso dos pontos', () => {
    expect(POINTS_NOTE).toBe(
      'Pontos não valem dinheiro: não podem ser sacados nem vendidos.'
    )
    expect(errorMessage('???')).toBe('Não deu para fazer isso agora. Tente de novo em instantes.')
    expect(errorMessage()).toBe('Não deu para fazer isso agora. Tente de novo em instantes.')
  })

  it('blockedMessage', () => {
    expect(blockedMessage('email')).toBe('Confirme seu e-mail para palpitar.')
    expect(blockedMessage('')).toBe('')
  })
})
