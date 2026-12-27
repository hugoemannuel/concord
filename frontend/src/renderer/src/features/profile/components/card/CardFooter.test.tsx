import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('./CardActions', () => ({
  default: ({ username }: { username?: string }) => <i data-acoes={username ?? 'sem @'} />
}))
vi.mock('../../../bots/components/card/BotCardExtras', () => ({ default: () => <i data-bot="" /> }))
vi.mock('../../../reports/components/ReportProfileButton', () => ({
  default: ({ hidden }: { hidden?: boolean }) => (hidden ? null : <i data-denunciar="" />)
}))
vi.mock('../../store/meActions', () => ({ changeMyStatus: vi.fn() }))

import { SALINHA_BOT_USER_ID } from '../../../music/lib/bots'
import CardFooter from './CardFooter'

const footer = (userId: string, view: { isMe?: boolean; isBot?: boolean; link?: string }): string =>
  renderToStaticMarkup(
    <CardFooter
      view={{ isMe: false, isBot: false, status: 'online', card: { display_name: 'Ana', username: 'ana' }, ...view } as never}
      userId={userId}
      close={() => undefined}
      onEditProfile={() => undefined}
      onEditNickname={() => undefined}
    />
  )

describe('pé do cartão de perfil', () => {
  it('pessoa: ações com o @ e denúncia, sem nada de bot', () => {
    const out = footer('u1', {})
    expect(out).toContain('data-acoes="ana"')
    expect(out).toContain('data-denunciar')
    expect(out).toContain('Copiar perfil')
    expect(out).not.toContain('data-bot')
  })

  it('quem não tem vínculo comigo (aberto pelo rank): dá para copiar o perfil', () => {
    expect(footer('u1', { link: 'none' })).toContain('Copiar perfil')
  })

  it('bot da comunidade: a ficha dele, mensagem sem pedido de amizade e denúncia', () => {
    const out = footer('b1', { isBot: true })
    expect(out).toContain('data-bot')
    expect(out).toContain('data-acoes="sem @"')
    expect(out).toContain('data-denunciar')
    expect(out).not.toContain('Copiar perfil')
  })

  it('bot do sistema: nada disso', () => {
    expect(footer(SALINHA_BOT_USER_ID, { isBot: true })).toBe('')
  })

  it('o meu: editar perfil', () => {
    const out = footer('eu', { isMe: true })
    expect(out).toContain('Editar perfil')
    expect(out).not.toContain('Copiar perfil')
  })
})
