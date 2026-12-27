import { describe, expect, it } from 'vitest'
import { deletionLoss, isDeletableChannel } from './channelDeletion'

describe('isDeletableChannel', () => {
  it.each([
    ['canal comum', {}, true],
    ['#avisos', { is_system: true, system_kind: 'notices' as const }, true],
    ['#musica', { is_system: true, system_kind: 'maestro' as const }, true],
    ['canal de alerta, que o servidor recria', { is_system: true, system_kind: 'alert_infra' as const }, false],
    ['canal de sistema sem tipo', { is_system: true, system_kind: null }, false],
    ['canal de sala de evento', { managed: true }, false]
  ])('%s', (_name, channel, deletable) => {
    expect(isDeletableChannel(channel)).toBe(deletable)
  })
})

describe('deletionLoss', () => {
  it('só #avisos e #musica têm algo a mais a perder', () => {
    expect(deletionLoss({ system_kind: 'notices' })).toContain('boas-vindas')
    expect(deletionLoss({ system_kind: 'maestro' })).toContain('Maestro')
    expect(deletionLoss({ system_kind: null })).toBeNull()
    expect(deletionLoss({})).toBeNull()
  })
})
