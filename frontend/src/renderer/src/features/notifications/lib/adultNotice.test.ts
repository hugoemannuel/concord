import { describe, expect, it } from 'vitest'
import { hideAdultContent } from './adultNotice'

describe('hideAdultContent', () => {
  const notice = { kind: 'mention' as const, title: 'Ana mencionou você', body: 'segredo', route: '/x' }

  it('canal 18+: só diz que chegou mensagem', () => {
    expect(hideAdultContent(notice, true)).toEqual({ ...notice, body: 'Nova mensagem em um canal 18+' })
  })

  it('canal comum e aviso nenhum ficam como estão', () => {
    expect(hideAdultContent(notice, false)).toBe(notice)
    expect(hideAdultContent(null, true)).toBeNull()
  })
})
