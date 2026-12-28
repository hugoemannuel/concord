import { topicFixture } from '../../topics/lib/topicFixture'
import type { Message } from '../../chat/api/messages'
import { inAppNotificationFor } from './inAppNotification'

const me = { id: 'me', username: 'mugis' }
const msg = (over: Partial<Message>): Message => ({
  id: 'm1',
  author_id: 'u1',
  author: { id: 'u1', username: 'ana', display_name: 'Ana' } as Message['author'],
  content: 'oi',
  created_at: '2026-10-30T01:00:00Z',
  ...over
})

describe('inAppNotificationFor (aviso com o app aberto, como o Discord)', () => {
  it('DM de outra pessoa fora da conversa aberta: avisa com o nome e o texto, e o toque abre a DM', () => {
    const n = inAppNotificationFor({ message: msg({ conversation_id: 'c1' }) }, me, null)
    expect(n).toEqual({ title: 'Ana', body: 'oi', data: { type: 'dm', conversation_id: 'c1', name: 'Ana', in_app: true } })
  })

  it('com a conversa aberta na tela não avisa; mensagem minha também não', () => {
    expect(inAppNotificationFor({ message: msg({ conversation_id: 'c1' }) }, me, { kind: 'conversation', id: 'c1' })).toBeNull()
    expect(inAppNotificationFor({ message: msg({ conversation_id: 'c1', author_id: 'me' }) }, me, null)).toBeNull()
  })

  it('bot que pediu para não avisar ninguém: o @meu_nome do texto não chama', () => {
    const quiet = msg({ channel_id: 'ch1', content: 'olha @Mugis!', suppress_mentions: true })
    expect(inAppNotificationFor({ message: quiet, server_id: 's1' }, me, null)).toBeNull()
  })

  it('canal: só quando me citam (@meu_nome ou @all), mesma regra do push', () => {
    const channel = { channel_id: 'ch1' }
    expect(inAppNotificationFor({ message: msg({ ...channel, content: 'bom dia' }), server_id: 's1' }, me, null)).toBeNull()
    expect(inAppNotificationFor({ message: msg({ ...channel, content: 'olha @Mugis!' }), server_id: 's1' }, me, null)).toEqual({
      title: 'Ana',
      body: 'olha @Mugis!',
      data: { type: 'mention', channel_id: 'ch1', server_id: 's1', name: '', in_app: true }
    })
    expect(inAppNotificationFor({ message: msg({ ...channel, content: '@all reunião', mention_everyone: 'all' }) }, me, null)).not.toBeNull()
    expect(inAppNotificationFor({ message: msg({ ...channel, content: 'mande para x@mugis.com' }) }, me, null)).toBeNull()
    expect(inAppNotificationFor({ message: msg({ ...channel, content: '@mugis' }) }, me, { kind: 'channel', id: 'ch1' })).toBeNull()
  })

  it('canal 18+: avisa sem o texto', () => {
    const n = inAppNotificationFor({ message: msg({ channel_id: 'ch1', content: '@all segredo', mention_everyone: 'all' }), age_restricted: true }, me, null)
    expect(n?.body).toBe('Nova mensagem em um canal 18+')
  })

  it('tópico de canal 18+: nem o título do tópico aparece', () => {
    const topic = topicFixture({ joined: true, name: 'título secreto' })
    const n = inAppNotificationFor({ message: msg({ channel_id: topic.id, content: 'segredo' }), server_id: 's1', age_restricted: true }, me, null, [], topic)
    expect(JSON.stringify(n)).not.toMatch(/secreto|segredo/)
    expect(n?.title).toContain('em um canal 18+')
    expect(n?.data.parent_id).toBe(topic.parent_id)
  })

  it('@all e @everyone só avisam quando o servidor liberou (mention_everyone), não pelo texto', () => {
    const channel = { channel_id: 'ch1' }
    expect(inAppNotificationFor({ message: msg({ ...channel, content: '@all reunião' }) }, me, null)).toBeNull()
    expect(inAppNotificationFor({ message: msg({ ...channel, content: '@everyone reunião', mention_everyone: 'all' }) }, me, null)).not.toBeNull()
    // @here não avisa pelo celular, como o push.
    expect(inAppNotificationFor({ message: msg({ ...channel, content: '@here', mention_everyone: 'here' }) }, me, null)).toBeNull()
  })

  it('menção de um cargo meu avisa; de um cargo que não tenho, não', () => {
    const pinged = msg({ channel_id: 'ch1', content: '@suporte alguém?', mention_roles: [{ id: 'r1', handle: 'suporte' }] })
    expect(inAppNotificationFor({ message: pinged, server_id: 's1' }, me, null, ['r1'])).toEqual({
      title: 'Ana',
      body: '@suporte alguém?',
      data: { type: 'mention', channel_id: 'ch1', server_id: 's1', name: '', in_app: true }
    })
    expect(inAppNotificationFor({ message: pinged, server_id: 's1' }, me, null, ['outro'])).toBeNull()
    expect(inAppNotificationFor({ message: pinged, server_id: 's1' }, me, null)).toBeNull()
  })

  it('cargo pingado com o meu nick é o cargo, não eu', () => {
    const pinged = msg({ channel_id: 'ch1', content: 'chama o @Mugis', mention_roles: [{ id: 'r9', handle: 'mugis' }] })
    expect(inAppNotificationFor({ message: pinged }, me, null, [])).toBeNull()
    expect(inAppNotificationFor({ message: pinged }, me, null, ['r9'])).not.toBeNull()
    // Handle maior que começa com o meu nick também não sou eu.
    const equipe = msg({ channel_id: 'ch1', content: '@mugis-time', mention_roles: [{ id: 'r8', handle: 'mugis-time' }] })
    expect(inAppNotificationFor({ message: equipe }, me, null, [])).toBeNull()
  })

  it('o nick tem que ser a palavra inteira: começo de um handle ou de uma palavra maior não sou eu', () => {
    const channel = { channel_id: 'ch1' }
    // Sem o cargo pingado (sem permissão ou no anti-spam), o texto continua sem me citar.
    expect(inAppNotificationFor({ message: msg({ ...channel, content: '@mugis-time bora' }) }, me, null)).toBeNull()
    expect(inAppNotificationFor({ message: msg({ ...channel, content: '@mugisão' }) }, me, null)).toBeNull()
    expect(inAppNotificationFor({ message: msg({ ...channel, content: 'foi o @mugis.' }) }, me, null)).not.toBeNull()
    expect(inAppNotificationFor({ message: msg({ ...channel, content: '(@mugis)' }) }, me, null)).not.toBeNull()
  })

  it('menção para @ curto (1 ou 2 caracteres) também avisa sem pegar palavra maior', () => {
    const channel = { channel_id: 'ch1' }
    expect(inAppNotificationFor({ message: msg({ ...channel, content: 'oi @a!' }), server_id: 's1' }, { id: 'me', username: 'a' }, null)).not.toBeNull()
    expect(inAppNotificationFor({ message: msg({ ...channel, content: 'oi @ab.' }), server_id: 's1' }, { id: 'me', username: 'ab' }, null)).not.toBeNull()
    expect(inAppNotificationFor({ message: msg({ ...channel, content: '@a-b não sou eu' }), server_id: 's1' }, { id: 'me', username: 'a' }, null)).toBeNull()
    expect(inAppNotificationFor({ message: msg({ ...channel, content: 'x@a.com' }), server_id: 's1' }, { id: 'me', username: 'a' }, null)).toBeNull()
  })

  it('sem texto (anexo, GIF, figurinha) usa uma descrição curta; texto longo é cortado', () => {
    expect(inAppNotificationFor({ message: msg({ conversation_id: 'c1', content: '' }) }, me, null)?.body).toBe('Enviou um anexo')
    const long = 'a'.repeat(300)
    expect(inAppNotificationFor({ message: msg({ conversation_id: 'c1', content: long }) }, me, null)?.body).toHaveLength(140)
  })

  it('mensagem do sistema (Maestro) não avisa', () => {
    expect(inAppNotificationFor({ message: msg({ conversation_id: 'c1', system_kind: 'music' }) }, me, null)).toBeNull()
  })

  describe('mensagem de tópico', () => {
    const topic = topicFixture({ joined: true, name: 'Raid' })
    const inTopic = msg({ channel_id: 't1' })

    it('quem participa é avisado sem menção; o toque abre o tópico e sabe o canal pai', () => {
      expect(inAppNotificationFor({ message: inTopic, server_id: 's1' }, me, null, [], topic)).toEqual({
        title: 'Ana em Raid',
        body: 'oi',
        data: { type: 'mention', channel_id: 't1', parent_id: 'c1', server_id: 's1', name: 'Raid', in_app: true }
      })
    })

    it('fica no servidor: não usa o apelido que dei a um amigo', () => {
      expect(inAppNotificationFor({ message: inTopic, server_id: 's1' }, me, null, [], topic, { u1: 'Prima' })?.title).toBe('Ana em Raid')
    })

    it('com o tópico aberto, ou depois de sair dele, não avisa', () => {
      expect(inAppNotificationFor({ message: inTopic }, me, { kind: 'channel', id: 't1' }, [], topic)).toBeNull()
      expect(inAppNotificationFor({ message: inTopic }, me, null, [], { ...topic, joined: false })).toBeNull()
    })
  })
})

describe('aviso com o apelido que dei', () => {
  const nicknames = { u1: 'Prima' }
  it('na DM vale o apelido; na menção de canal, o nome de sempre', () => {
    const dm = inAppNotificationFor({ message: msg({ conversation_id: 'c1' }) }, me, null, [], undefined, nicknames)
    expect(dm).toMatchObject({ title: 'Prima', data: { name: 'Prima' } })
    const mention = inAppNotificationFor({ message: msg({ channel_id: 'ch1', content: '@mugis' }), server_id: 's1' }, me, null, [], undefined, nicknames)
    expect(mention?.title).toBe('Ana')
  })
})
