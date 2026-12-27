import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  target: null as null | { userId: string; name: string; serverId?: string },
  onConfirm: null as null | (() => Promise<void>),
  copyProfile: vi.fn(),
  commitMe: vi.fn(),
  success: vi.fn(),
  error: vi.fn()
}))

vi.mock('../../friends/components/ConfirmModal', () => ({
  default: (p: {
    title: string
    danger?: boolean
    children: React.ReactNode
    onConfirm: () => Promise<void>
  }) => {
    state.onConfirm = p.onConfirm
    return (
      <section data-danger={String(p.danger)}>
        <h2>{p.title}</h2>
        {p.children}
      </section>
    )
  }
}))
vi.mock('../store/copyProfileStore', () => ({
  useCopyProfileStore: (select: (s: unknown) => unknown) =>
    select({ target: state.target, close: () => {} })
}))
vi.mock('../api/copyProfile', () => ({ copyProfile: state.copyProfile }))
vi.mock('../../auth/store/accountActions', () => ({ commitMe: state.commitMe }))
vi.mock('../../../shared/store/toastStore', () => ({
  showToast: { success: state.success, error: state.error }
}))

import { renderToStaticMarkup } from 'react-dom/server'
import CopyProfileHost from './CopyProfileHost'

const open = (): string => renderToStaticMarkup(<CopyProfileHost />)

describe('CopyProfileHost', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.target = { userId: 'u1', name: 'Ana', serverId: 's1' }
  })

  it('sem pedido, nada na tela', () => {
    state.target = null
    expect(open()).toBe('')
  })

  it('diz de quem é, o que troca e o que continua meu', () => {
    const out = open()
    expect(out).toContain('Copiar o perfil de Ana?')
    expect(out).toContain('a moldura')
    expect(out).toContain('Seu nome, sua foto e seu banner continuam os mesmos.')
    expect(out).toContain('data-danger="false"')
  })

  it('confirmar copia, troca a minha conta na hora e avisa', async () => {
    const me = { id: 'eu', banner_color: '#112233' }
    state.copyProfile.mockResolvedValue(me)
    open()
    await state.onConfirm?.()
    expect(state.copyProfile).toHaveBeenCalledWith('u1', 's1')
    expect(state.commitMe).toHaveBeenCalledWith(me)
    expect(state.success).toHaveBeenCalledWith('Perfil copiado!')
  })

  it('se não der, avisa e a minha conta fica como está', async () => {
    state.copyProfile.mockRejectedValue(new Error('sem rede'))
    open()
    await state.onConfirm?.()
    expect(state.commitMe).not.toHaveBeenCalled()
    expect(state.error).toHaveBeenCalledOnce()
    expect(state.success).not.toHaveBeenCalled()
  })
})
