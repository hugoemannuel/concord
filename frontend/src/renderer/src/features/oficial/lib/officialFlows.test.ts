import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  answer: vi.fn(),
  join: vi.fn(),
  removeLocalServer: vi.fn(),
  fetchServers: vi.fn(),
  handleServerDeleted: vi.fn(),
  fetchSettings: vi.fn(),
  loadWelcome: vi.fn(),
  success: vi.fn(),
  error: vi.fn()
}))
vi.mock('../api/officialServer', () => ({ answerOfficialIntro: h.answer, joinOfficialServer: h.join, getOfficialServer: vi.fn() }))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: { getState: () => ({ removeLocalServer: h.removeLocalServer, fetchServers: h.fetchServers }) }
}))
vi.mock('../../boasvindas/store/boasVindasStore', () => ({ useBoasVindasStore: { getState: () => ({ load: h.loadWelcome }) } }))
vi.mock('../../chat/store/chatStore', () => ({ useChatStore: { getState: () => ({ handleServerDeleted: h.handleServerDeleted }) } }))
vi.mock('../../notifications/store/notifySettingsStore', () => ({
  useNotifySettingsStore: { getState: () => ({ fetchSettings: h.fetchSettings }) }
}))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { success: h.success, error: h.error } }))

import type { OfficialServer } from '../api/officialServer'
import { useOfficialServerStore } from '../store/officialServerStore'
import { answerIntro } from './answerIntro'
import { openOfficial } from './openOfficial'

const server: OfficialServer = {
  server_id: 's1',
  name: 'Salinha Oficial',
  icon_url: null,
  member_count: 700,
  level: 3,
  is_member: true,
  intro_pending: true
}
const outside = { ...server, is_member: false, intro_pending: false }
const go = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  h.loadWelcome.mockResolvedValue(undefined)
  useOfficialServerStore.getState().reset()
  useOfficialServerStore.setState({ server, checked: true })
})

describe('answerIntro', () => {
  it('continuar: a janela some e a pessoa fica onde está', async () => {
    h.answer.mockResolvedValue({ ...server, intro_pending: false })
    expect(await answerIntro(server, true, go)).toBe(true)
    expect(h.answer).toHaveBeenCalledWith(true)
    expect(useOfficialServerStore.getState().server?.intro_pending).toBe(false)
    expect(go).not.toHaveBeenCalled()
    expect(h.removeLocalServer).not.toHaveBeenCalled()
  })

  it('continuar: as boas-vindas já estão prontas quando a janela fecha, e a falta delas não prende ninguém', async () => {
    h.answer.mockImplementation(async () => {
      expect(h.loadWelcome).toHaveBeenCalledWith('s1')
      return { ...server, intro_pending: false }
    })
    h.loadWelcome.mockRejectedValue(new Error('Sem conexão'))
    expect(await answerIntro(server, true, go)).toBe(true)
    expect(h.answer).toHaveBeenCalledTimes(1)
  })

  it('sair: o servidor some da lista e o aviso ensina a voltar', async () => {
    h.answer.mockResolvedValue(outside)
    expect(await answerIntro(server, false, go)).toBe(true)
    expect(h.loadWelcome).not.toHaveBeenCalled()
    expect(h.removeLocalServer).toHaveBeenCalledWith('s1')
    expect(h.handleServerDeleted).toHaveBeenCalledWith('s1')
    expect(go).toHaveBeenCalledWith('/friends')
    expect(h.success.mock.calls[0][0]).toContain('rank de servidores')
  })

  it('sem conexão: nada muda e a janela continua', async () => {
    h.answer.mockRejectedValue(new Error('Sem conexão'))
    expect(await answerIntro(server, false, go)).toBe(false)
    expect(h.removeLocalServer).not.toHaveBeenCalled()
    expect(useOfficialServerStore.getState().server?.intro_pending).toBe(true)
    expect(h.error).toHaveBeenCalled()
  })
})

describe('openOfficial', () => {
  it('quem está nele só abre', async () => {
    await openOfficial(server, go)
    expect(h.join).not.toHaveBeenCalled()
    expect(go).toHaveBeenCalledWith('/servers/s1')
  })

  it('quem saiu entra de novo, e a lista chega antes da tela', async () => {
    h.join.mockResolvedValue({ ...server, intro_pending: false })
    await openOfficial(outside, go)
    expect(h.fetchServers).toHaveBeenCalled()
    expect(h.fetchSettings).toHaveBeenCalled()
    expect(h.fetchServers.mock.invocationCallOrder[0]).toBeLessThan(go.mock.invocationCallOrder[0])
    expect(go).toHaveBeenCalledWith('/servers/s1')
  })

  it('banido: explica e fica onde está', async () => {
    h.join.mockRejectedValue(Object.assign(new Error('banned'), { code: 'banned' }))
    await openOfficial(outside, go)
    expect(h.error).toHaveBeenCalledWith('Você foi banido deste servidor.')
    expect(go).not.toHaveBeenCalled()
  })
})
