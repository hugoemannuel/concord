import { Perm } from '../../servers/lib/permissions'
import { channelWriteAccess, dmWriteAccess, OPEN_ACCESS } from './writeAccess'

const write = Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES

describe('o que dá para escrever', () => {
  it('sem Enviar mensagens: o aviso fica no lugar do campo', () => {
    expect(channelWriteAccess(Perm.VIEW_CHANNEL).disabledReason).toBe('Você não tem permissão para enviar mensagens neste canal.')
    expect(channelWriteAccess(Perm.VIEW_CHANNEL, { isTopic: true }).disabledReason).toBe('Você não tem permissão para enviar mensagens neste tópico.')
    expect(channelWriteAccess(write).disabledReason).toBeNull()
  })

  it('anexo e /tts têm a própria permissão', () => {
    expect(channelWriteAccess(write)).toMatchObject({ canAttach: false, canSendTTS: false })
    expect(channelWriteAccess(write | Perm.ATTACH_FILES | Perm.SEND_TTS_MESSAGES)).toMatchObject({ canAttach: true, canSendTTS: true })
    expect(channelWriteAccess(Perm.ATTACH_FILES).canAttach).toBe(false)
  })

  it('modo lento: isento com Gerenciar mensagens ou Gerenciar canais', () => {
    const slow = { slowmodeSeconds: 30 }
    expect(channelWriteAccess(write, slow).slowmode).toEqual({ seconds: 30, exempt: false })
    expect(channelWriteAccess(write | Perm.MANAGE_MESSAGES, slow).slowmode.exempt).toBe(true)
    expect(channelWriteAccess(write | Perm.MANAGE_CHANNELS, slow).slowmode.exempt).toBe(true)
  })

  it('DM: bot só lê, bloqueada não recebe, o resto livre', () => {
    expect(dmWriteAccess({ withBot: true, blocked: false }).disabledReason).toBe('O Salinha Bot só manda avisos; não dá para responder.')
    expect(dmWriteAccess({ withBot: false, blocked: true }).disabledReason).toBe('Você bloqueou esta pessoa. Desbloqueie para mandar mensagens.')
    expect(dmWriteAccess({ withBot: false, blocked: false })).toBe(OPEN_ACCESS)
  })
})
