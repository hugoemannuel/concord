import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../app/router', () => ({ default: { state: { location: { pathname: '/' } } } }))
vi.mock('../../servers/hooks/useServerAccess', () => ({ useServerAccess: () => ({ can: () => access.manage }) }))
const access = vi.hoisted(() => ({ manage: true }))

import { webhook } from '../lib/webhookFixture'
import ChannelWebhooksLink from './ChannelWebhooksLink'
import WebhookEditor from './WebhookEditor'

const channel = (over = {}): never => ({ id: 'c1', name: 'geral', type: 'text', ...over }) as never
const noop = (): void => undefined

describe('atalho em Editar canal', () => {
  const link = (c: never): string => renderToStaticMarkup(<ChannelWebhooksLink channel={c} onOpen={noop} />)
  it('só para quem gerencia o servidor, em canal de texto', () => {
    expect(link(channel())).toContain('Webhooks')
    expect(link(channel({ type: 'voice' }))).toBe('')
    access.manage = false
    expect(link(channel())).toBe('')
    access.manage = true
  })
})

describe('editor do webhook', () => {
  const out = renderToStaticMarkup(
    <WebhookEditor webhook={webhook()} channels={[channel()]} onSaved={noop} onDeleted={noop} />
  )
  it('o segredo nunca aparece na tela, nem nos exemplos', () => {
    expect(out).toContain('/api/webhooks/w1/••••••••')
    expect(out).toContain('••••••••/github')
    expect(out).not.toContain('segredo')
  })
  it('testar, trocar o endereço e apagar; salvar só com mudança', () => {
    for (const text of ['Testar agora', 'Gerar endereço novo', 'Apagar webhook', 'Copiar endereço']) {
      expect(out).toContain(text)
    }
    expect(out).not.toContain('>Salvar<')
  })
})
