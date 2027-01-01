import { describe, expect, it } from 'vitest'
import { QUICK_EMOTES } from './emotes'
import {
  messageMenuGroups,
  quickReactions,
  shiftActions,
  type MessageMenuInput
} from './messageMenu'

describe('quickReactions', () => {
  it('3 reações rápidas: as primeiras das atuais (ainda não há "mais usadas")', () => {
    expect(quickReactions()).toEqual(QUICK_EMOTES.slice(0, 3))
    expect(quickReactions()).toHaveLength(3)
  })

  it('respeita a lista e a quantidade, sem repetir', () => {
    expect(quickReactions(['😀', '😀', '🔥', '👍'], 2)).toEqual(['😀', '🔥'])
    expect(quickReactions(['😀'], 3)).toEqual(['😀'])
  })
})

const all: MessageMenuInput = {
  canReact: true,
  canEdit: true,
  canPin: true,
  isPinned: false,
  canCopy: true,
  canDelete: true,
  deleteLabel: 'Excluir mensagem'
}

const labels = (groups: ReturnType<typeof messageMenuGroups>): string[][] =>
  groups.map((g) => g.map((i) => i.label))

describe('messageMenuGroups', () => {
  it('tópico: criar, ver o que existe ou nada', () => {
    const first = (topic?: 'open' | 'create'): string | undefined =>
      messageMenuGroups({ ...all, topic })[0].at(-1)?.label
    expect(first('create')).toBe('Criar tópico')
    expect(first('open')).toBe('Ver tópico')
    expect(first()).toBe('Responder')
  })

  it('minha mensagem com tudo: grupos como no Discord, excluir por último e em vermelho', () => {
    const groups = messageMenuGroups(all)
    expect(labels(groups)).toEqual([
      ['Adicionar reação', 'Editar mensagem', 'Responder'],
      ['Fixar mensagem', 'Copiar texto'],
      ['Excluir mensagem']
    ])
    expect(groups[2][0]).toMatchObject({ action: 'delete', danger: true })
    expect(groups[0].every((i) => !i.danger)).toBe(true)
  })

  it('encaminhar entra depois de responder, quando dá para encaminhar', () => {
    expect(labels(messageMenuGroups({ ...all, canForward: true }))[0]).toEqual([
      'Adicionar reação',
      'Editar mensagem',
      'Responder',
      'Encaminhar'
    ])
    expect(messageMenuGroups({ ...all, canForward: true })[0][3]).toMatchObject({ action: 'forward' })
  })

  it('mensagem fixada: oferece desafixar', () => {
    const groups = messageMenuGroups({ ...all, isPinned: true })
    expect(groups[1][0]).toMatchObject({ action: 'unpin', label: 'Desafixar mensagem' })
  })

  it('mensagem de outra pessoa, sem moderação: só reagir, responder e copiar', () => {
    const groups = messageMenuGroups({
      ...all,
      canEdit: false,
      canPin: false,
      canDelete: false
    })
    expect(labels(groups)).toEqual([['Adicionar reação', 'Responder'], ['Copiar texto']])
  })

  it('sem permissão de reagir e sem texto: some o grupo vazio', () => {
    const groups = messageMenuGroups({
      ...all,
      canReact: false,
      canEdit: false,
      canPin: false,
      canCopy: false,
      canDelete: false
    })
    expect(labels(groups)).toEqual([['Responder']])
  })

  it('o rótulo de excluir vem de fora (moderação, comentário)', () => {
    const groups = messageMenuGroups({ ...all, deleteLabel: 'Excluir mensagem (moderação)' })
    expect(groups[2][0].label).toBe('Excluir mensagem (moderação)')
  })

  it('favoritar fica junto de fixar e copiar', () => {
    const groups = messageMenuGroups({ ...all, canFavorite: true })
    expect(labels(groups)[1]).toEqual(['Fixar mensagem', 'Favoritar', 'Copiar texto'])
    expect(groups[1][1]).toMatchObject({ action: 'favorite' })
  })

  it('mensagem favorita: oferece remover das favoritas', () => {
    const groups = messageMenuGroups({ ...all, canFavorite: true, isFavorite: true })
    expect(groups[1][1]).toMatchObject({ action: 'unfavorite', label: 'Remover das favoritas' })
  })

  it('me lembrar vem depois de favoritar; com lembrete marcado, oferece mudar', () => {
    const groups = messageMenuGroups({ ...all, canFavorite: true, canRemind: true })
    expect(labels(groups)[1]).toEqual(['Fixar mensagem', 'Favoritar', 'Me lembrar', 'Copiar texto'])
    expect(labels(messageMenuGroups({ ...all, canRemind: true, hasReminder: true }))[1]).toContain('Mudar lembrete')
  })

  it('denunciar mensagem entra no último grupo em vermelho quando habilitado', () => {
    const groups = messageMenuGroups({ ...all, canEdit: false, canDelete: false, canReport: true })
    expect(groups[2]).toEqual([{ action: 'report', label: 'Denunciar mensagem', danger: true }])
  })
})

describe('shiftActions', () => {
  const actions = (input: Partial<MessageMenuInput>): string[] =>
    shiftActions(messageMenuGroups({ ...all, ...input })).map((i) => i.action)

  it('tudo o que dá para fazer, na ordem da barra, com excluir no fim e em vermelho', () => {
    const input = { ...all, canFavorite: true, canForward: true }
    expect(actions(input)).toEqual(['copy', 'favorite', 'pin', 'reply', 'react', 'edit', 'forward', 'delete'])
    expect(shiftActions(messageMenuGroups(input)).at(-1)).toMatchObject({ label: 'Excluir mensagem', danger: true })
  })

  it('só o que a pessoa já pode no menu: mensagem de outra pessoa, sem moderação', () => {
    expect(actions({ canEdit: false, canPin: false, canDelete: false })).toEqual(['copy', 'reply', 'react'])
  })

  it('fixada e favorita: oferece o contrário', () => {
    expect(actions({ canFavorite: true, isFavorite: true, isPinned: true }).slice(0, 3)).toEqual(['copy', 'unfavorite', 'unpin'])
  })

  it('o que é raro (super reação, tópico, lembrete, denúncia) continua só no "Mais"', () => {
    expect(actions({ canSuperReact: true, topic: 'create', canRemind: true, canReport: true })).toEqual(['copy', 'pin', 'reply', 'react', 'edit', 'delete'])
  })
})
