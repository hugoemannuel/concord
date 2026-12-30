import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DirectStatus } from '../api/direct'

const answer = vi.hoisted(() => ({ status: null as DirectStatus | null, failed: false }))
vi.mock('../hooks/useDirectStatus', () => ({ useDirectStatus: () => answer }))
// O render estático não suporta o portal do Modal.
vi.mock('../../../shared/ui/Modal', () => ({
  default: ({ open, title, children }: { open: boolean; title?: string; children?: ReactNode }) =>
    open ? (
      <section>
        {title}
        {children}
      </section>
    ) : null
}))

import { useModerateUserStore } from '../store/moderateUserStore'
import ModerateUserModal, { ModerateForm } from './ModerateUserModal'

const target = (name: string | null): void =>
  void Object.assign(useModerateUserStore.getInitialState(), { target: name && { userId: 'u1', name } })
const html = (): string => renderToStaticMarkup(<ModerateUserModal />)

describe('janela Moderar', () => {
  afterEach(() => {
    target(null)
    Object.assign(answer, { status: null, failed: false })
  })

  it('fechada, carregando, com falha e com as ações', () => {
    expect(html()).toBe('')
    target('Ana')
    expect(html()).toContain('Moderar Ana')
    expect(html()).not.toContain('Banir')
    answer.failed = true
    expect(html()).toContain('Não foi possível carregar a conta')
    Object.assign(answer, { failed: false, status: { moderator: false, suspended: false, punishment: null, blocked: '' } })
    expect(html()).toContain('Banir da Salinha')
  })

  it('cada botão abre o seu formulário', () => {
    const form = (id: 'suspend' | 'ban' | 'reactivate' | 'role'): string =>
      renderToStaticMarkup(
        <ModerateForm form={id} moderator={false} userId="u1" busy={false} onCancel={vi.fn()} run={vi.fn()} />
      )
    expect(form('suspend')).toContain('Por quanto tempo')
    expect(form('ban')).toContain('Banir conta')
    expect(form('reactivate')).toContain('Reativar a conta?')
    expect(form('role')).toContain('Tornar moderador')
  })
})
