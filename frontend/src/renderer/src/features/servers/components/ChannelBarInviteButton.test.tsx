import { afterEach, describe, expect, it, vi } from 'vitest'
import type React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const hook = vi.hoisted(() => ({
  open: null as boolean | null,
  setOpen: vi.fn(),
  buttonOnClick: undefined as (() => void) | undefined,
  modalOnClose: undefined as (() => void) | undefined
}))

vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>()
  return {
    ...react,
    useState: (init: unknown) => [hook.open !== null ? hook.open : init, hook.setOpen]
  }
})

vi.mock('../../../shared/ui/Button', async (original) => {
  const mod = await original<typeof import('../../../shared/ui/Button')>()
  const RealButton = mod.default
  return {
    default: (props: React.ComponentProps<typeof RealButton>) => {
      hook.buttonOnClick = props.onClick as (() => void) | undefined
      return <RealButton {...props} />
    }
  }
})

vi.mock('../../call/components/InviteFriendsModal', () => ({
  default: (props: { open: boolean; callId: string; onClose: () => void }) => {
    hook.modalOnClose = props.onClose
    return <div data-convite-call={props.callId} data-aberto={String(props.open)} />
  }
}))

import ChannelBarInviteButton from './ChannelBarInviteButton'

const noop = (): void => {}

afterEach(() => {
  hook.open = null
  hook.setOpen.mockClear()
  hook.buttonOnClick = undefined
  hook.modalOnClose = undefined
})

describe('ChannelBarInviteButton', () => {
  it('não renderiza nada quando kind é none', () => {
    const html = renderToStaticMarkup(
      <ChannelBarInviteButton invite={{ kind: 'none' }} onInviteServer={noop} />
    )
    expect(html).toBe('')
  })

  it('modo server: mantém botão Convidar oculto abaixo de sm e dispara onInviteServer', () => {
    const onInviteServer = vi.fn()
    const html = renderToStaticMarkup(
      <ChannelBarInviteButton invite={{ kind: 'server' }} onInviteServer={onInviteServer} />
    )
    expect(html).toContain('Convidar')
    expect(html).not.toContain('Convidar para a call')
    expect(html).toContain('type="button"')
    expect(html).toContain('title="Convidar"')
    expect(html).toContain('width="16"')
    expect(html).toContain('height="16"')
    expect(html).toContain('max-sm:hidden')
    expect(html).toContain('max-md:sr-only')
    expect(html).not.toContain('data-convite-call')
    hook.buttonOnClick?.()
    expect(onInviteServer).toHaveBeenCalledTimes(1)
  })

  it('modo call: visível em todas as larguras com container query, aria-haspopup e modal da call', () => {
    const html = renderToStaticMarkup(
      <ChannelBarInviteButton invite={{ kind: 'call', callId: 'call-1' }} onInviteServer={noop} />
    )
    expect(html).toContain('Convidar para a call')
    expect(html).toContain('type="button"')
    expect(html).toContain('whitespace-nowrap')
    expect(html).not.toContain('max-sm:hidden')
    expect(html).toContain('@max-[379px]:sr-only')
    expect(html).toContain('@max-[379px]:size-10')
    expect(html).toContain('width="16"')
    expect(html).toContain('height="16"')
    expect(html).toContain('title="Convidar para a call"')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('data-convite-call="call-1"')
    expect(html).toContain('data-aberto="false"')
  })

  it('modo call: usa key da callId e abre/fecha o modal pelos handlers', () => {
    const outer = ChannelBarInviteButton({
      invite: { kind: 'call', callId: 'call-42' },
      onInviteServer: noop
    })
    expect(outer?.key).toBe('call-42')

    hook.open = true
    const html = renderToStaticMarkup(
      <ChannelBarInviteButton invite={{ kind: 'call', callId: 'call-42' }} onInviteServer={noop} />
    )
    expect(html).toContain('data-aberto="true"')

    hook.buttonOnClick?.()
    expect(hook.setOpen).toHaveBeenLastCalledWith(true)

    hook.modalOnClose?.()
    expect(hook.setOpen).toHaveBeenLastCalledWith(false)
  })
})
