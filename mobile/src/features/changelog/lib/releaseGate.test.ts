import type { ChangelogRelease } from '../api/changelog'
import { gateView, releaseOfBuild, seenToWrite } from './releaseGate'

const releases: ChangelogRelease[] = [
  { version: '1.2.0', released_at: '2026-12-20T12:00:00Z', summary: '', entries: [{ kind: 'feature', text: 'Nova', highlight: true }] },
  { version: '1.1.0', released_at: '2026-12-10T12:00:00Z', summary: '', entries: [] }
]

describe('releaseOfBuild', () => {
  it('a mais nova publicada até o APK ser montado', () => {
    expect(releaseOfBuild(releases, '2026-12-28T12:00:00Z')).toBe('1.2.0')
    expect(releaseOfBuild(releases, '2026-12-15T12:00:00Z')).toBe('1.1.0')
  })

  it('sem data, ou montado antes de tudo: não sabe', () => {
    expect(releaseOfBuild(releases, null)).toBeNull()
    expect(releaseOfBuild(releases, '2026-01-01T12:00:00Z')).toBeNull()
    expect(releaseOfBuild([], '2026-12-28T12:00:00Z')).toBeNull()
  })
})

describe('gateView', () => {
  it('atualizou e há destaques: novidades', () => {
    expect(gateView(releases, '1.2.0', '1.1.0')).toEqual({ kind: 'whatsNew', current: '1.2.0', groups: [{ version: '1.2.0', features: ['Nova'], fixes: [] }] })
  })

  it('sem destaques novos (ou primeira vez): nada, com a versão atual para gravar como vista', () => {
    expect(gateView(releases, '1.2.0', '1.2.0')).toEqual({ kind: 'none', current: '1.2.0' })
    expect(gateView(releases, '1.2.0', null)).toEqual({ kind: 'none', current: '1.2.0' })
  })
})

describe('seenToWrite', () => {
  it('sem janela e versão atual diferente da vista: grava a atual', () => {
    expect(seenToWrite({ kind: 'none', current: '1.2.0' }, null)).toBe('1.2.0')
    expect(seenToWrite({ kind: 'none', current: '1.2.0' }, '1.1.0')).toBe('1.2.0')
  })

  it('já gravada, sem versão conhecida ou com a janela aberta: nada', () => {
    expect(seenToWrite({ kind: 'none', current: '1.2.0' }, '1.2.0')).toBeNull()
    expect(seenToWrite({ kind: 'none', current: null }, null)).toBeNull()
    expect(seenToWrite({ kind: 'whatsNew', current: '1.2.0', groups: [] }, '1.1.0')).toBeNull()
  })
})
