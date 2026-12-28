import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  call: {
    status: 'active',
    canStream: true,
    isScreenSharing: false,
    startScreenShare: vi.fn(),
    stopScreenShare: vi.fn()
  }
}))
vi.mock('../store/callStore', () => ({
  useCallStore: (sel: (s: typeof h.call) => unknown) => sel(h.call)
}))
vi.mock('./LiveOptionsCard', () => ({ default: () => <u data-card /> }))
vi.mock('../lib/screenSourceSwitch', () => ({ switchScreenSource: vi.fn() }))

import { renderToStaticMarkup } from 'react-dom/server'
import ScreenShareControl, { type ScreenShareTrigger } from './ScreenShareControl'

/** O que o botão recebe para se desenhar. */
function trigger(startLabel?: string): ScreenShareTrigger {
  let got: ScreenShareTrigger | undefined
  const html = renderToStaticMarkup(
    <ScreenShareControl startLabel={startLabel}>
      {(value) => {
        got = value
        return <button type="button" />
      }}
    </ScreenShareControl>
  )
  expect(html).not.toContain('data-card')
  return got as ScreenShareTrigger
}

beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(h.call, { status: 'active', canStream: true, isScreenSharing: false })
})

describe('ScreenShareControl', () => {
  it('sem live, o clique começa uma, como sempre', () => {
    const button = trigger()
    expect(button).toMatchObject({
      label: 'Compartilhar tela',
      title: 'Compartilhar tela',
      sharing: false,
      disabled: false
    })
    expect(button.popup).toEqual({})
    button.onClick()
    expect(h.call.startScreenShare).toHaveBeenCalledTimes(1)
    expect(trigger('Transmitir tela').label).toBe('Transmitir tela')
  })

  // Regressão (issue 941): o clique encerrava a live na hora.
  it('com a live no ar, o clique abre as opções e não encerra nada', () => {
    h.call.isScreenSharing = true
    const button = trigger()
    expect(button).toMatchObject({
      label: 'Opções da transmissão',
      sharing: true,
      disabled: false
    })
    expect(button.title).toBeUndefined()
    expect(button.popup).toEqual({ 'aria-haspopup': 'dialog', 'aria-expanded': false })
    button.onClick()
    expect(h.call.stopScreenShare).not.toHaveBeenCalled()
    expect(h.call.startScreenShare).not.toHaveBeenCalled()
  })

  it('sem permissão trava, mas quem já está ao vivo ainda chega às opções', () => {
    h.call.canStream = false
    expect(trigger()).toMatchObject({
      disabled: true,
      title: 'Você não pode transmitir neste canal'
    })
    h.call.isScreenSharing = true
    expect(trigger().disabled).toBe(false)
  })

  it('fora da chamada, trava', () => {
    h.call.status = 'connecting'
    expect(trigger().disabled).toBe(true)
  })
})
