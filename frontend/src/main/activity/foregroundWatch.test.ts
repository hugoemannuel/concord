import type { ChildProcess } from 'child_process'
import { EventEmitter } from 'events'
import { PassThrough } from 'stream'
import { afterEach, describe, expect, it, vi } from 'vitest'

const spawn = vi.hoisted(() => vi.fn())
const helper = vi.hoisted(() => ({ exists: true }))
vi.mock('child_process', () => ({ spawn }))
vi.mock('fs', () => ({ existsSync: () => helper.exists }))
vi.mock('../screen/screenAudio', () => ({ helperPath: () => 'concord-audio.exe', logAudio: vi.fn() }))

import { startForegroundWatch, stopForegroundWatch } from './foregroundWatch'

function fakeHelper(): ChildProcess & { stdout: PassThrough; kill: ReturnType<typeof vi.fn> } {
  const child = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough(), kill: vi.fn() })
  spawn.mockReturnValueOnce(child)
  return child as never
}

const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve))

afterEach(() => {
  stopForegroundWatch()
  spawn.mockReset()
  helper.exists = true
})

describe('startForegroundWatch', () => {
  it('abre um helper só, repassa a janela da frente e ignora linha estranha', async () => {
    const child = fakeHelper()
    const onChange = vi.fn()
    startForegroundWatch(onChange)
    startForegroundWatch(onChange)
    expect(spawn).toHaveBeenCalledOnce()
    child.stdout.write('fullscreen 42 0 0 1920 1080\nlinha estranha\nnone\n')
    await flush()
    expect(onChange.mock.calls).toEqual([[{ pid: 42, monitor: { x: 0, y: 0, width: 1920, height: 1080 } }], [null]])
  })

  it.each([
    ['saiu', (child: EventEmitter) => child.emit('exit', 1)],
    ['não iniciou', (child: EventEmitter) => child.emit('error', new Error('ENOENT'))]
  ])('helper que %s: avisa e não reabre até sair da call', (_name, end) => {
    const child = fakeHelper()
    const onChange = vi.fn()
    startForegroundWatch(onChange)
    end(child)
    expect(onChange).toHaveBeenCalledWith(null)
    startForegroundWatch(onChange)
    expect(spawn).toHaveBeenCalledOnce()
  })

  it('parar fecha o helper, e o que ele ainda disser não conta', async () => {
    const child = fakeHelper()
    const onChange = vi.fn()
    startForegroundWatch(onChange)
    stopForegroundWatch()
    expect(child.kill).toHaveBeenCalledOnce()
    child.stdout.write('none\n')
    child.emit('exit', 0)
    await flush()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('sem o helper no lugar, nem tenta', () => {
    helper.exists = false
    startForegroundWatch(vi.fn())
    expect(spawn).not.toHaveBeenCalled()
  })

  // Regressão (spawn EPERM em produção): o antivírus faz o Node lançar em vez de emitir 'error'.
  it('Windows que recusa abrir o helper: desiste até sair da call, sem derrubar quem chamou', () => {
    spawn.mockImplementation(() => {
      throw new Error('spawn EPERM')
    })
    expect(() => startForegroundWatch(vi.fn())).not.toThrow()
    startForegroundWatch(vi.fn())
    expect(spawn).toHaveBeenCalledOnce()
    stopForegroundWatch()
    startForegroundWatch(vi.fn())
    expect(spawn).toHaveBeenCalledTimes(2)
  })
})
