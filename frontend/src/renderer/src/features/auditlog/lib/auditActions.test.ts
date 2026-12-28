import { describe, expect, it } from 'vitest'
import type { AuditEntry } from '../api/auditLog'
import { ACTION_GROUPS, AUDIT_ACTIONS, actionInfo, describeEntry, sentenceText } from './auditActions'

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 1,
  action: 'member.kick',
  created_at: '2026-10-30T12:00:00Z',
  actor_id: 'a1',
  actor_name: 'Fulano',
  actor_avatar_url: null,
  target_type: 'member',
  target_id: 'b2',
  target_name: 'Ciclano',
  channel_id: '',
  channel_name: '',
  changes: [],
  reason: '',
  ...over
})

const text = (over: Partial<AuditEntry>): string => sentenceText(describeEntry(entry(over)))

describe('frase de cada registro', () => {
  it('quem fez e o alvo membro vêm com @ e em destaque', () => {
    const parts = describeEntry(entry({}))
    expect(sentenceText(parts)).toBe('@Fulano expulsou @Ciclano')
    expect(parts.filter((p) => p.strong).map((p) => p.text)).toEqual(['@Fulano', '@Ciclano'])
  })

  it('canal, cargo e lugar entram pelo nome guardado', () => {
    expect(text({ action: 'channel.create', target_type: 'channel', target_name: 'geral' })).toBe(
      '@Fulano criou o canal geral'
    )
    expect(
      text({ action: 'message.delete', channel_name: 'geral' })
    ).toBe('@Fulano apagou uma mensagem de @Ciclano em geral')
    expect(
      text({
        action: 'channel.overwrite.update',
        target_type: 'role',
        target_name: 'Moderação',
        channel_name: 'segredo'
      })
    ).toBe('@Fulano alterou as permissões de Moderação em segredo')
    expect(
      text({ action: 'channel.overwrite.update', target_type: 'member', channel_name: 'segredo' })
    ).toBe('@Fulano alterou as permissões de @Ciclano em segredo')
  })

  it('dar e tirar cargo usam o cargo das mudanças', () => {
    expect(text({ action: 'member.role.add', changes: [{ field: 'role', after: 'VIP' }] })).toBe(
      '@Fulano deu o cargo VIP a @Ciclano'
    )
    expect(text({ action: 'member.role.remove', changes: [{ field: 'role', before: 'VIP' }] })).toBe(
      '@Fulano tirou o cargo VIP de @Ciclano'
    )
  })

  it('castigo direto, por votação e tirado', () => {
    expect(text({ action: 'voice.castigo', changes: [{ field: 'via', after: 'direct' }] })).toBe(
      '@Fulano pôs @Ciclano de castigo'
    )
    expect(text({ action: 'voice.castigo', changes: [{ field: 'via', after: 'vote' }] })).toBe(
      '@Fulano abriu a votação e @Ciclano ficou de castigo'
    )
    expect(text({ action: 'voice.castigo.lift', changes: [] })).toBe('@Fulano tirou o castigo de @Ciclano')
  })

  it('pedido de entrada diz quem aceitou e quem recusou', () => {
    expect(text({ action: 'join_request.approve' })).toBe('@Fulano aceitou o pedido de entrada de @Ciclano')
    expect(text({ action: 'join_request.decline' })).toBe('@Fulano recusou o pedido de entrada de @Ciclano')
    expect(actionInfo('join_request.approve')).toMatchObject({ label: 'Pedido de entrada aceito', tone: 'create' })
    expect(actionInfo('join_request.decline')).toMatchObject({ label: 'Pedido de entrada recusado', tone: 'delete' })
    expect(ACTION_GROUPS.find((g) => g.label === 'Membros')?.actions).toEqual(
      expect.arrayContaining(['join_request.approve', 'join_request.decline'])
    )
  })

  it('silenciar e liberar dependem do valor novo', () => {
    const at = { channel_name: 'Sala 1' }
    expect(text({ action: 'voice.mute', ...at, changes: [{ field: 'mute', after: true }] })).toBe(
      '@Fulano silenciou @Ciclano em Sala 1'
    )
    expect(text({ action: 'voice.mute', ...at, changes: [{ field: 'mute', after: false }] })).toBe(
      '@Fulano liberou a voz de @Ciclano em Sala 1'
    )
    expect(text({ action: 'voice.deafen', ...at, changes: [{ field: 'deaf', after: true }] })).toBe(
      '@Fulano ensurdeceu @Ciclano em Sala 1'
    )
    expect(text({ action: 'voice.deafen', ...at, changes: [{ field: 'deaf', after: false }] })).toBe(
      '@Fulano liberou o áudio de @Ciclano em Sala 1'
    )
  })

  it('reordenar canais diz o tipo; canal principal tem frase própria', () => {
    expect(text({ action: 'channel.reorder', changes: [{ field: 'type', after: 'voice' }] })).toBe(
      '@Fulano reordenou os canais de voz'
    )
    expect(text({ action: 'channel.reorder', changes: [{ field: 'type', after: 'text' }] })).toBe(
      '@Fulano reordenou os canais de texto'
    )
    expect(text({ action: 'channel.reorder', changes: [{ field: 'type', after: 'layout' }] })).toBe(
      '@Fulano reorganizou as categorias e os canais'
    )
    expect(
      text({
        action: 'server.update',
        target_type: 'server',
        channel_name: 'avisos',
        changes: [{ field: 'primary_channel', after: 'c1' }]
      })
    ).toBe('@Fulano definiu avisos como canal principal')
    expect(text({ action: 'server.update', target_type: 'server', changes: [{ field: 'name' }] })).toBe(
      '@Fulano atualizou o servidor'
    )
  })

  it('tópico: fechar, fixar e apagar têm frase própria', () => {
    const update = (field: string, after?: boolean): string =>
      text({ action: 'channel.update', target_type: 'channel', target_name: 'Churrasco', changes: [{ field, after }] })
    expect(update('locked', true)).toBe('@Fulano fechou o tópico Churrasco')
    expect(update('locked')).toBe('@Fulano reabriu o tópico Churrasco')
    expect(update('pinned', true)).toBe('@Fulano fixou o tópico Churrasco')
    expect(update('pinned')).toBe('@Fulano desafixou o tópico Churrasco')
    expect(update('name')).toBe('@Fulano editou o canal Churrasco')
    expect(
      text({ action: 'channel.delete', target_type: 'channel', target_name: 'Churrasco', changes: [{ field: 'type', before: 'topic' }] })
    ).toBe('@Fulano apagou o tópico Churrasco')
  })

  it('sem nome: conta removida, sistema e item apagado', () => {
    expect(text({ actor_name: '' })).toBe('Usuário removido expulsou @Ciclano')
    expect(text({ actor_name: '', actor_id: '', action: 'member.join' })).toBe('O sistema entrou no servidor')
    expect(text({ action: 'channel.delete', target_type: 'channel', target_name: '' })).toBe(
      '@Fulano apagou o canal (sem nome)'
    )
  })

  it('ação desconhecida (app mais velho que o servidor) não quebra', () => {
    expect(text({ action: 'algo.novo' as AuditEntry['action'] })).toBe('@Fulano fez uma alteração')
    expect(actionInfo('algo.novo').tone).toBe('update')
  })
})

describe('edição de emojis, figurinhas e sons', () => {
  it('cada edição tem frase própria, tom de mudança e fica no grupo das expressões', () => {
    expect(text({ action: 'emoji.update', target_type: 'emoji', target_name: 'festa' })).toBe(
      '@Fulano editou o emoji festa'
    )
    expect(text({ action: 'sticker.update', target_type: 'sticker', target_name: 'risada' })).toBe(
      '@Fulano editou a figurinha risada'
    )
    expect(text({ action: 'sound.update', target_type: 'sound', target_name: 'Corneta' })).toBe(
      '@Fulano editou o som Corneta'
    )
    expect(actionInfo('emoji.update')).toMatchObject({ label: 'Emoji editado', tone: 'update' })
    expect(actionInfo('sticker.update').label).toBe('Figurinha editada')
    expect(actionInfo('sound.update').label).toBe('Som editado')
    const group = ACTION_GROUPS.find((g) => g.label === 'Emojis, figurinhas e sons')
    expect(group?.actions).toEqual(expect.arrayContaining(['emoji.update', 'sticker.update', 'sound.update']))
  })
})

describe('catálogo de ações', () => {
  it('toda ação tem frase, rótulo, grupo e tom, e está em um grupo do filtro', () => {
    const grouped = ACTION_GROUPS.flatMap((g) => g.actions)
    expect([...grouped].sort()).toEqual([...AUDIT_ACTIONS].sort())
    for (const action of AUDIT_ACTIONS) {
      expect(actionInfo(action).label.length).toBeGreaterThan(0)
      expect(text({ action })).not.toBe('@Fulano fez uma alteração')
    }
  })

  it('apagar, expulsar e banir são vermelhos; criar é verde', () => {
    expect(actionInfo('member.ban').tone).toBe('delete')
    expect(actionInfo('channel.delete').tone).toBe('delete')
    expect(actionInfo('role.create').tone).toBe('create')
    expect(actionInfo('role.update').tone).toBe('update')
  })
})

describe('limpeza de mensagens em lote', () => {
  it('mostra a quantidade, no plural e no singular', () => {
    expect(text({ action: 'message.purge', changes: [{ field: 'count', after: 4500 }] })).toBe(
      '@Fulano apagou 4.500 mensagens próprias'
    )
    expect(text({ action: 'message.purge', changes: [{ field: 'count', after: 1 }] })).toBe(
      '@Fulano apagou 1 mensagem própria'
    )
    expect(actionInfo('message.purge').label).toBe('Mensagens apagadas em lote')
    expect(ACTION_GROUPS.find((g) => g.label === 'Mensagens')?.actions).toContain('message.purge')
  })
})

describe('webhooks', () => {
  it('criar, editar, trocar o endereço e apagar têm frase com o nome e o canal', () => {
    const webhook = { target_type: 'webhook', target_name: 'Avisos', channel_id: 'c1', channel_name: 'geral' }
    expect(text({ ...webhook, action: 'webhook.create' })).toBe('@Fulano criou o webhook Avisos em geral')
    expect(text({ ...webhook, action: 'webhook.update' })).toBe('@Fulano editou o webhook Avisos em geral')
    expect(text({ ...webhook, action: 'webhook.token' })).toBe('@Fulano gerou um endereço novo para o webhook Avisos')
    expect(text({ ...webhook, action: 'webhook.delete' })).toBe('@Fulano apagou o webhook Avisos de geral')
    expect(ACTION_GROUPS.find((g) => g.label === 'Webhooks')?.actions).toHaveLength(4)
  })
})

describe('denúncias', () => {
  it('resolve e arquiva têm rótulo, tom e frase com alvo opcional', () => {
    expect(text({ action: 'report.resolve', target_type: 'member', target_name: 'Ciclano' })).toBe(
      '@Fulano resolveu uma denúncia contra @Ciclano'
    )
    expect(text({ action: 'report.dismiss', target_type: 'report', target_name: '' })).toBe(
      '@Fulano arquivou uma denúncia'
    )
    expect(actionInfo('report.resolve')).toMatchObject({ label: 'Denúncia resolvida', tone: 'create' })
    expect(actionInfo('report.dismiss')).toMatchObject({ label: 'Denúncia arquivada', tone: 'update' })
    expect(ACTION_GROUPS.find((g) => g.label === 'Denúncias')?.actions).toEqual([
      'report.resolve',
      'report.dismiss'
    ])
  })
})
