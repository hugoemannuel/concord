import { describe, expect, it } from 'vitest'
import type { WsEvent } from '../../../shared/api/ws'
import { ApiError } from '../../../shared/api/client'
import { handleBoasVindasEvent } from './boasVindasStart'
import { isStaleWelcome, welcomeErrorMessage } from './errors'
import { pickChannels } from './channels'

it('cada evento relê a parte dele', () => {
  const calls: string[] = []
  const send = (type: string, payload: unknown): void =>
    handleBoasVindasEvent({ type, payload } as WsEvent, {
      configChanged: (id) => calls.push(`config ${id}`),
      memberChanged: (id) => calls.push(`membro ${id}`)
    })
  send('boasvindas:config', { server_id: 's1' })
  send('boasvindas:member', { server_id: 's2' })
  send('boasvindas:member', null)
  send('server:update', { server_id: 's1' })
  expect(calls).toEqual(['config s1', 'membro s2'])
})

describe('erros', () => {
  it('traduz pelo código e diz quando a tela ficou velha', () => {
    const changed = new ApiError(409, 'x', 'rules_changed')
    expect(welcomeErrorMessage(changed, 'f')).toMatch(/acabaram de mudar/)
    expect(isStaleWelcome(changed)).toBe(true)
    expect(welcomeErrorMessage(new ApiError(403, 'x', 'missing_permission'), 'f')).toBe('Você não tem permissão para isso.')
    expect(isStaleWelcome(new ApiError(403, 'x', 'rules_pending'))).toBe(true)
    expect(isStaleWelcome(new Error('rede'))).toBe(false)
  })
})

it('pickChannels segue a ordem do dono e pula o que não vejo', () => {
  const channels = [
    { id: 'a', name: 'a' },
    { id: 'b', name: 'b' }
  ]
  expect(pickChannels(channels, ['b', 'x', 'a']).map((c) => c.id)).toEqual(['b', 'a'])
})
