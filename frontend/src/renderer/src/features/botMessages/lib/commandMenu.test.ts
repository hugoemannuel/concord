import { describe, expect, it } from 'vitest'
import { MUSIC_COMMANDS } from '../../music/lib/music'
import { TTS_SUGGESTION } from '../../tts/lib/ttsCommand'
import {
  botMenuCommands,
  builtinMenuCommands,
  COMMAND_MENU_IDLE,
  commandMenuView,
  startsGroup,
  typedBotCommand,
  type CommandMenuState
} from './commandMenu'
import type { CommandBot } from './types'

const dado: CommandBot = {
  id: 'b1',
  username: 'dado',
  display_name: 'Dado',
  avatar_url: '/a.png',
  commands: [
    { name: 'rolar', description: 'Rola um dado', options: [{ name: 'lados', description: '', type: 'integer' }] },
    { name: 'skip', description: 'Pula a rodada' }
  ]
}
const forca: CommandBot = {
  id: 'b2',
  username: 'forca',
  display_name: 'Forca',
  commands: [{ name: 'enrolar', description: 'Enrola' }, { name: 'forca', description: 'Começa' }]
}
const all = [...builtinMenuCommands([...MUSIC_COMMANDS, TTS_SUGGESTION]), ...botMenuCommands([dado, forca])]
const view = (input: string, state: CommandMenuState = COMMAND_MENU_IDLE): { names: string[]; highlight: number } => {
  const { items, highlight } = commandMenuView(input, all, state)
  return { names: items.map((i) => `${i.group.name}${i.command}`), highlight }
}

describe('commandMenuView', () => {
  it('só "/": todos, agrupados por bot', () => {
    const { names, highlight } = view('/')
    expect(names).toEqual([
      'Maestro/play', 'Maestro/skip', 'Maestro/fila', 'Maestro/help', 'Salinha/tts',
      'Dado/rolar', 'Dado/skip', 'Forca/enrolar', 'Forca/forca'
    ])
    expect(highlight).toBe(0)
  })

  it('acha por qualquer parte do nome; quem começa com o texto vem antes', () => {
    expect(view('/rol').names).toEqual(['Dado/rolar', 'Forca/enrolar'])
    expect(view('/enr').names).toEqual(['Forca/enrolar'])
    expect(view('/ila').names).toEqual(['Maestro/fila'])
    // pelo apelido do Maestro, sem ligar para maiúscula nem acento
    expect(view('/PÚL').names).toEqual(['Maestro/skip'])
  })

  it('cada bot aparece num grupo só, mesmo com a busca', () => {
    const groups = commandMenuView('/r', all, COMMAND_MENU_IDLE).items.map((i) => i.group.id)
    expect(groups).toEqual([...groups].sort((a, b) => groups.indexOf(a) - groups.indexOf(b)))
  })

  it('comando nosso inteiro: sem destaque, e o Enter manda como sempre (ganha do bot de mesmo nome)', () => {
    expect(view('/play').highlight).toBe(-1)
    expect(view('/skip').highlight).toBe(-1)
    expect(view('/p').highlight).toBe(-1)
  })

  it('comando de bot inteiro: destacado, para o Enter abrir', () => {
    const { names, highlight } = view('/enrolar')
    expect(names[highlight]).toBe('Forca/enrolar')
    expect(view('/rolar')).toEqual({ names: ['Dado/rolar', 'Forca/enrolar'], highlight: 0 })
  })

  it('no empate, o Maestro vem antes do bot', () => {
    const placar = { ...dado, commands: [{ name: 'placar', description: '' }] }
    const { items, highlight } = commandMenuView(
      '/pl', [...builtinMenuCommands(MUSIC_COMMANDS), ...botMenuCommands([placar])], COMMAND_MENU_IDLE
    )
    expect(items[highlight].command).toBe('/play')
  })

  it('"/comando " de bot continua à mostra: é onde se escolhe de qual bot, e não vai como texto', () => {
    const two = botMenuCommands([dado, { ...dado, id: 'b3', display_name: 'Outro' }])
    const { items, highlight } = commandMenuView('/rolar ', two, COMMAND_MENU_IDLE)
    expect(items.map((i) => i.group.name)).toEqual(['Dado', 'Outro'])
    expect(highlight).toBe(0)
    expect(view('/skip ').names).toEqual([])
    expect(view('/rolar agora').names).toEqual([])
  })

  it('texto comum, comando com texto depois e nada encontrado: lista fechada', () => {
    for (const input of ['oi', '/play queen', '/zzz', '']) {
      expect(view(input)).toEqual({ names: [], highlight: -1 })
    }
  })

  it('o destaque escolhido vale enquanto o texto for o mesmo; Esc fecha até ele mudar', () => {
    const state: CommandMenuState = { choice: { input: '/', index: 2 }, dismissed: null }
    expect(view('/', state).highlight).toBe(2)
    expect(view('/f', state).highlight).toBe(0)
    expect(view('/', { choice: null, dismissed: '/' }).names).toEqual([])
    expect(view('/f', { choice: null, dismissed: '/' }).names.length).toBeGreaterThan(0)
  })
})

describe('startsGroup', () => {
  it('título só no primeiro de cada bot', () => {
    const { items } = commandMenuView('/', all, COMMAND_MENU_IDLE)
    expect(items.map((_, i) => startsGroup(items, i))).toEqual([
      true, false, false, false, true, true, false, true, false
    ])
  })
})

describe('typedBotCommand', () => {
  it('nome inteiro e espaço abre o preenchimento', () => {
    expect(typedBotCommand('/rolar ', all)?.key).toBe('b1:rolar')
    expect(typedBotCommand('/ROLAR ', all)?.key).toBe('b1:rolar')
  })
  it('comando nosso, nome repetido em dois bots ou texto no meio: não abre', () => {
    expect(typedBotCommand('/skip ', all)).toBeNull()
    expect(typedBotCommand('/rolar', all)).toBeNull()
    expect(typedBotCommand('/rolar 6', all)).toBeNull()
    expect(typedBotCommand('oi ', all)).toBeNull()
    expect(typedBotCommand('/rolar ', botMenuCommands([dado, { ...dado, id: 'b3' }]))).toBeNull()
  })
})

describe('texto de uso', () => {
  it('mostra as opções: obrigatória entre <>, opcional entre []', () => {
    const [item] = botMenuCommands([
      {
        ...dado,
        commands: [
          {
            name: 'x',
            description: 'd',
            options: [
              { name: 'a', description: '', type: 'string', required: true },
              { name: 'b', description: '', type: 'string' }
            ]
          }
        ]
      }
    ])
    expect(item).toMatchObject({ usage: '/x <a> [b]', description: 'd', group: { name: 'Dado', avatarUrl: '/a.png' } })
  })
})
