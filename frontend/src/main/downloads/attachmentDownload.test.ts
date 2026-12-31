import { EventEmitter } from 'events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const handlers = new Map<string, (...args: unknown[]) => unknown>()
vi.mock('electron', () => ({
  ipcMain: { handle: (name: string, fn: (...args: unknown[]) => unknown) => handlers.set(name, fn) }
}))

import { attachmentUrl, downloadServers, registerAttachmentDownload } from './attachmentDownload'

const SERVERS = ['https://salinha.example']
const URL_OK = 'https://salinha.example/api/media/6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f?token=tk'

describe('attachmentUrl', () => {
  it('só arquivo do chat dos nossos servidores', () => {
    expect(attachmentUrl(URL_OK, SERVERS)).toBe(URL_OK)
    for (const bad of [
      42,
      'nada',
      URL_OK.replace('salinha', 'golpe'),
      'https://salinha.example/api/users/me',
      'https://salinha.example/api/media/../users/me',
      'file:///etc/passwd'
    ]) {
      expect(attachmentUrl(bad, SERVERS)).toBeNull()
    }
  })
})

it('o backend local só vale no dev', () => {
  expect(downloadServers(SERVERS, false)).toEqual(SERVERS)
  expect(downloadServers(SERVERS, true)).toContain('http://localhost:8080')
})

describe('attachment:download', () => {
  const session = new EventEmitter()
  const contents = { session, downloadURL: vi.fn() }
  const win = { webContents: contents, isDestroyed: () => false, setProgressBar: vi.fn() }
  const ask = (url: unknown = URL_OK, sender: unknown = contents): unknown =>
    handlers.get('attachment:download')!({ sender }, url)

  const startItem = (url: string): EventEmitter => {
    const item = Object.assign(new EventEmitter(), {
      getURL: () => url,
      getTotalBytes: () => 200,
      getReceivedBytes: () => 50
    })
    session.emit('will-download', {}, item)
    return item
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    registerAttachmentDownload(() => win as never, SERVERS)
  })
  afterEach(() => vi.useRealTimers())

  it('baixa pelo Electron, com o andamento na barra de tarefas, e diz como acabou', async () => {
    const done = ask()
    expect(contents.downloadURL).toHaveBeenCalledWith(URL_OK)
    startItem('https://outro.example/x').emit('done', {}, 'interrupted')
    const item = startItem(URL_OK)
    item.emit('updated')
    expect(win.setProgressBar).toHaveBeenLastCalledWith(0.25)
    item.emit('done', {}, 'completed')
    expect(await done).toBe('completed')
    expect(win.setProgressBar).toHaveBeenLastCalledWith(-1)
    expect(session.listenerCount('will-download')).toBe(0)
  })

  it('não começou: desiste e não fica escutando', async () => {
    const done = ask()
    vi.advanceTimersByTime(30_000)
    expect(await done).toBe('interrupted')
    expect(session.listenerCount('will-download')).toBe(0)
  })

  it('endereço de fora ou outra página: não baixa', async () => {
    expect(await ask('https://golpe.example/api/media/x')).toBe('interrupted')
    expect(await ask(URL_OK, {})).toBe('interrupted')
    expect(contents.downloadURL).not.toHaveBeenCalled()
  })
})
