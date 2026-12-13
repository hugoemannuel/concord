import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div role="dialog" data-title={title}>
      {children}
    </div>
  )
}))
vi.mock('../../chat/store/chatStore', () => ({ useChatStore: { getState: () => ({}) } }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { success: vi.fn() } }))

const hooks = vi.hoisted(() => ({
  session: { view: 'loading', progress: { remaining: 0 }, start: vi.fn() } as Record<string, unknown>
}))
vi.mock('../hooks/usePurgeSession', () => ({ usePurgeSession: () => hooks.session }))
vi.mock('../hooks/usePurgeTargets', () => ({ usePurgeTargets: () => ({ servers: [], dms: [] }) }))
vi.mock('../hooks/usePurgeCount', () => ({ usePurgeCount: () => 312 }))

import PurgeMessagesModal from './PurgeMessagesModal'

const html = (view: string, progress = { remaining: 0 }): string => {
  hooks.session = { view, progress, start: vi.fn() }
  return renderToStaticMarkup(<PurgeMessagesModal onClose={vi.fn()} />)
}

describe('PurgeMessagesModal', () => {
  it('título aprovado e nada enquanto carrega', () => {
    const out = html('loading')
    expect(out).toContain('data-title="Apagar minhas mensagens"')
    expect(out).not.toContain('<form')
  })

  it('formulário com a contagem', () => {
    expect(html('form')).toContain('312 mensagens')
  })

  it('progresso', () => {
    expect(html('progress', { remaining: 12 })).toContain('faltam 12')
  })
})
