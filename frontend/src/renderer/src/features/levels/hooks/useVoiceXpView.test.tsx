import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const call = vi.hoisted(() => ({ callId: null as string | null }))
// O callStore puxa o áudio da chamada; aqui só interessa em qual call estou.
vi.mock('../../call/store/callStore', () => ({
  useCallStore: <T,>(pick: (s: typeof call) => T): T => pick(call)
}))
// SSR lê o estado atual do zustand (mesmo truque do ServerLevel.test).
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) =>
  getSnapshot()
)

import { useNatalGiftsStore } from '../../seasonal/store/natalGiftsStore'
import { useXpEventStore } from '../../xpEvents/store/xpEventStore'
import type { XpEvent } from '../../xpEvents/lib/xpEvents'
import type { VoiceXpView } from '../lib/voiceXpExplain'
import { useBoostStore } from '../store/boostStore'
import { useVoiceXpView } from './useVoiceXpView'

const me = {
  user_id: 'u1',
  level: 12,
  xp: 5000,
  xp_into_level: 0,
  xp_for_next: 1420,
  voice_seconds: 0
}
const happyHour: XpEvent = {
  id: 1,
  kind: 'happy_hour',
  percent: 200,
  starts_at: '2026-12-25T18:00:00-03:00',
  ends_at: '2026-12-25T21:00:00-03:00'
}

function view(): VoiceXpView {
  let seen: VoiceXpView | null = null
  function Probe(): null {
    seen = useVoiceXpView(me, null)
    return null
  }
  renderToStaticMarkup(<Probe />)
  return seen!
}

describe('useVoiceXpView', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: Date.parse('2026-12-25T19:00:00-03:00') })
    call.callId = 'c1'
    useBoostStore.setState({ byCall: {} })
    useXpEventStore.setState({ active: null, next: null })
    useNatalGiftsStore.setState({ status: null })
  })
  afterEach(() => vi.useRealTimers())

  it('sem bônus nenhum', () => {
    expect(view().bonuses).toEqual([])
  })

  it('só vale o bônus da call em que estou', () => {
    useBoostStore.setState({ byCall: { c2: { percent: 150, eligible: 5 } } })
    expect(view().bonuses).toEqual([])
    call.callId = 'c2'
    expect(view().bonuses).toEqual([{ label: '5 pessoas ganhando XP', value: '1,5x' }])
  })

  it('evento de agora com o tempo que falta, inclusive o próximo que já começou', () => {
    const row = { label: 'Happy Hour, termina em 2 h 00 min', value: '2x' }
    useXpEventStore.setState({ active: happyHour })
    expect(view().bonuses).toEqual([row])
    useXpEventStore.setState({ active: null, next: happyHour })
    expect(view().bonuses).toEqual([row])
    vi.setSystemTime(Date.parse('2026-12-25T21:00:00-03:00'))
    expect(view().bonuses).toEqual([])
  })

  it('badge de Natal só no dia 25', () => {
    useNatalGiftsStore.setState({
      status: { total: 0, open: true, boost: { percent: 100, earned: true, active: true } }
    })
    expect(view().bonuses).toEqual([{ label: 'Seu badge de Natal', value: '+1x' }])
    expect(view().status.text).toBe('Ganhando 20 XP por minuto')
    vi.setSystemTime(Date.parse('2026-12-26T12:00:00-03:00'))
    expect(view().bonuses).toEqual([])
  })
})
