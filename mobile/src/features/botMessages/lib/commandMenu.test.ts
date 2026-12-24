import { MUSIC_COMMANDS } from '../../music/lib/music'
import {
  botMenuCommands,
  builtinMenuCommands,
  commandMenuItems,
  sentBotCommand,
  startsGroup,
  typedBotCommand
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
const all = [...builtinMenuCommands(MUSIC_COMMANDS), ...botMenuCommands([dado, forca])]
const names = (input: string): string[] => commandMenuItems(input, all).map((i) => `${i.group.name}${i.command}`)

describe('commandMenuItems', () => {
  it('só "/": todos, agrupados por bot, os nossos antes', () => {
    expect(names('/')).toEqual(['Maestro/play', 'Maestro/skip', 'Maestro/fila', 'Maestro/help', 'Dado/rolar', 'Dado/skip', 'Forca/enrolar', 'Forca/forca'])
  })

  it('acha por qualquer parte do nome; quem começa com o texto vem antes', () => {
    expect(names('/rol')).toEqual(['Dado/rolar', 'Forca/enrolar'])
    expect(names('/enr')).toEqual(['Forca/enrolar'])
    expect(names('/ila')).toEqual(['Maestro/fila'])
    // pelo apelido do Maestro, sem ligar para maiúscula nem acento
    expect(names('/PÚL')).toEqual(['Maestro/skip'])
  })

  it('cada bot aparece num grupo só, mesmo com a busca', () => {
    const groups = commandMenuItems('/r', all).map((i) => i.group.id)
    expect(groups).toEqual([...groups].sort((a, b) => groups.indexOf(a) - groups.indexOf(b)))
  })

  it('"/comando " de dois bots continua à mostra: é onde se escolhe de qual; comando nosso, não', () => {
    const two = botMenuCommands([dado, { ...dado, id: 'b3', display_name: 'Outro' }])
    expect(commandMenuItems('/rolar ', two).map((i) => i.group.name)).toEqual(['Dado', 'Outro'])
    expect(names('/skip ')).toEqual([])
    expect(names('/rolar agora')).toEqual([])
  })

  it('texto comum, comando com texto depois e nada encontrado: lista fechada', () => {
    for (const input of ['oi', '/play queen', '/zzz', '']) expect(names(input)).toEqual([])
  })
})

describe('startsGroup', () => {
  it('título só no primeiro de cada bot', () => {
    const items = commandMenuItems('/', all)
    expect(items.map((_, i) => startsGroup(items, i))).toEqual([true, false, false, false, true, false, true, false])
  })
})

describe('sentBotCommand', () => {
  it('"/comando" de um bot abre o preenchimento em vez de ir como texto', () => {
    expect(sentBotCommand('/rolar', all)?.key).toBe('b1:rolar')
    expect(sentBotCommand(' /Rolar  ', all)?.key).toBe('b1:rolar')
  })
  it('de dois bots com o mesmo comando, o primeiro da lista', () => {
    expect(sentBotCommand('/rolar', botMenuCommands([dado, { ...dado, id: 'b3' }]))?.key).toBe('b1:rolar')
  })
  it('comando nosso, comando pela metade e texto comum vão para a conversa', () => {
    for (const input of ['/skip', '/ro', '/rolar 6', 'oi', '']) expect(sentBotCommand(input, all)).toBeNull()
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
