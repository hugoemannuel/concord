import { PassThrough } from 'stream'
import { describe, expect, it, vi } from 'vitest'
import { logHelperStderr, MAX_LINES, withoutTokens } from './helperLog'

const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve))

describe('logHelperStderr', () => {
  it('linha a linha, com teto por live', async () => {
    const log = vi.fn()
    const stderr = new PassThrough()
    logHelperStderr(stderr, log)
    stderr.write('som: programa sem áu')
    stderr.write('dio\n')
    await flush()
    expect(log.mock.calls).toEqual([['helper: som: programa sem áudio']])
    stderr.write('erro\n'.repeat(MAX_LINES * 2))
    await flush()
    expect(log).toHaveBeenCalledTimes(MAX_LINES)
  })

  it('o token da sala não vai para o arquivo', () => {
    const jwt = ['eyJhbGciOiJ', 'eyJpc3MiOiJ', 'c2ln-_'].join('.')
    expect(withoutTokens(`falhou em wss://x/rtc?access_token=${jwt}&v=1`)).toBe(
      'falhou em wss://x/rtc?access_token=[token]&v=1'
    )
  })

  it('sem stderr: nada a fazer', () => {
    expect(() => logHelperStderr(null, vi.fn())).not.toThrow()
  })
})
