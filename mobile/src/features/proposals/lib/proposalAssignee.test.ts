import { githubUsernameError, needsTakeover } from './proposals'

describe('needsTakeover', () => {
  const ana = { assignee: { id: 'ana', name: 'Ana' } }

  it('card de outro dev: confirma antes de mover', () => {
    expect(needsTakeover(ana, 'beto', 'in_progress')).toBe(true)
    expect(needsTakeover(ana, 'beto', 'proposed')).toBe(true)
    expect(needsTakeover(ana, 'beto', 'rejected')).toBe(true)
  })

  it('arrastar para Concluída não tira de ninguém (pode ser só o deploy)', () => {
    expect(needsTakeover(ana, 'beto', 'done')).toBe(false)
  })

  it('card meu ou sem ninguém: move direto', () => {
    expect(needsTakeover(ana, 'ana', 'proposed')).toBe(false)
    expect(needsTakeover({ assignee: null }, 'beto', 'in_progress')).toBe(false)
    expect(needsTakeover({}, 'beto', 'in_progress')).toBe(false)
    expect(needsTakeover(ana, null, 'in_progress')).toBe(false)
  })
})

describe('githubUsernameError', () => {
  it('aceita o formato do GitHub, com @ opcional, e vazio (apaga)', () => {
    expect(githubUsernameError('dev-tech')).toBeNull()
    expect(githubUsernameError(' @Dev123 ')).toBeNull()
    expect(githubUsernameError('')).toBeNull()
  })

  it('recusa o que o GitHub não aceita', () => {
    for (const bad of ['-comeca', 'tem espaço', 'a--b', 'fim-', 'a'.repeat(40), 'acento-é']) {
      expect(githubUsernameError(bad)).not.toBeNull()
    }
  })
})
