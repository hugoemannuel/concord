import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ onClick: null as null | (() => void) }))
vi.mock('../../../../shared/ui/Button', () => ({
  default: (p: { onClick: () => void; children: React.ReactNode }) => {
    state.onClick = p.onClick
    return <button>{p.children}</button>
  }
}))

import { renderToStaticMarkup } from 'react-dom/server'
import { useCopyProfileStore } from '../../store/copyProfileStore'
import CopyProfileButton from './CopyProfileButton'

const ana = { userId: 'u1', name: 'Ana', serverId: 's1' }

describe('CopyProfileButton', () => {
  beforeEach(() => useCopyProfileStore.getState().close())

  it('fecha o cartão e pede a confirmação de quem é', () => {
    const onOpen = vi.fn()
    expect(renderToStaticMarkup(<CopyProfileButton target={ana} onOpen={onOpen} />)).toContain(
      'Copiar perfil'
    )
    state.onClick?.()
    expect(onOpen).toHaveBeenCalledOnce()
    expect(useCopyProfileStore.getState().target).toEqual(ana)
  })
})
