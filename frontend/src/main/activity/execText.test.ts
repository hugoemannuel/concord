import { afterEach, describe, expect, it, vi } from 'vitest'

const execFile = vi.hoisted(() => vi.fn())
vi.mock('child_process', () => ({ execFile }))

import { execText } from './execText'

type Done = (error: Error | null, stdout: string) => void
const answers = (error: Error | null, stdout: string): void => {
  execFile.mockImplementationOnce((_file: string, _args: string[], _options: object, done: Done) => done(error, stdout))
}

afterEach(() => execFile.mockReset())

describe('execText', () => {
  it('devolve o que o programa escreveu', async () => {
    answers(null, 'jogo.exe')
    expect(await execText('tasklist', ['/nh'], { windowsHide: true })).toBe('jogo.exe')
    expect(execFile).toHaveBeenCalledWith('tasklist', ['/nh'], { windowsHide: true }, expect.any(Function))
  })

  it('programa que falhou = null', async () => {
    answers(new Error('saiu com 1'), '')
    expect(await execText('reg', [])).toBeNull()
  })

  // Regressão (spawn EPERM e spawn UNKNOWN em produção): o antivírus ou o Windows sem recursos faz o Node LANÇAR em
  // vez de avisar pelo callback, e a promessa rejeitada parava a detecção do jogo naquela volta.
  it('Windows que recusa abrir o processo (o Node lança) = null, sem rejeitar', async () => {
    execFile.mockImplementationOnce(() => {
      throw Object.assign(new Error('spawn EPERM'), { code: 'EPERM' })
    })
    expect(await execText('powershell', [])).toBeNull()
  })
})
