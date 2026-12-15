import { describe, expect, it } from 'vitest'
import {
  MAX_PROOFS,
  MAX_PROOF_BYTES,
  addProofs,
  conductErrorMessage,
  emptyDraft,
  validateDraft
} from './conductForm'
import { ApiError } from '../../../shared/api/client'

const image = (name = 'a.png', size = 10, type = 'image/png'): File => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

describe('validateDraft', () => {
  it('sem escolher o motivo não passa (não há padrão)', () => {
    expect(validateDraft(emptyDraft())).toEqual({ ok: false, error: 'Escolha o motivo.' })
  })
  it('outro motivo passa sem texto nem prova', () => {
    expect(validateDraft({ ...emptyDraft(), kind: 'other' })).toEqual({ ok: true })
  })
  it('má conduta pede o motivo', () => {
    expect(validateDraft({ kind: 'conduct', reason: '   ', proofs: [image()] })).toEqual({
      ok: false,
      error: 'Escreva o motivo.'
    })
  })
  it('má conduta pede pelo menos uma prova', () => {
    expect(validateDraft({ kind: 'conduct', reason: 'spam', proofs: [] })).toEqual({
      ok: false,
      error: 'Anexe pelo menos uma imagem de prova.'
    })
  })
  it('motivo acima de 512 caracteres não passa (conta caractere, não byte)', () => {
    expect(validateDraft({ kind: 'conduct', reason: 'é'.repeat(512), proofs: [image()] }).ok).toBe(true)
    expect(validateDraft({ kind: 'conduct', reason: 'é'.repeat(513), proofs: [image()] }).ok).toBe(false)
  })
  it('com motivo e prova, passa', () => {
    expect(validateDraft({ kind: 'conduct', reason: 'spam', proofs: [image()] })).toEqual({ ok: true })
  })
})

describe('addProofs', () => {
  it('junta as imagens aceitas', () => {
    const a = image('a.png')
    const b = image('b.jpg', 10, 'image/jpeg')
    expect(addProofs([a], [b])).toEqual({ proofs: [a, b] })
  })
  it('recusa o que não é imagem e diz por quê', () => {
    const r = addProofs([], [image('a.pdf', 10, 'application/pdf')])
    expect(r.proofs).toEqual([])
    expect(r.error).toBe('A prova precisa ser uma imagem PNG, JPG, GIF ou WebP.')
  })
  it('recusa imagem acima de 5 MB', () => {
    const r = addProofs([], [image('g.png', MAX_PROOF_BYTES + 1)])
    expect(r.proofs).toEqual([])
    expect(r.error).toBe('Cada imagem pode ter até 5 MB.')
  })
  it('para em 4 imagens', () => {
    const many = Array.from({ length: MAX_PROOFS + 2 }, (_, i) => image(`${i}.png`))
    const r = addProofs([], many)
    expect(r.proofs).toHaveLength(MAX_PROOFS)
    expect(r.error).toBe('São até 4 imagens de prova.')
  })
})

describe('conductErrorMessage', () => {
  it('traduz o código do servidor', () => {
    expect(conductErrorMessage(new ApiError(400, 'x', 'no_proof'), 'falhou')).toBe(
      'Anexe pelo menos uma imagem de prova.'
    )
    expect(conductErrorMessage(new ApiError(413, 'x', 'too_large'), 'falhou')).toBe(
      'Cada imagem pode ter até 5 MB.'
    )
  })
  it('usa as mensagens de moderação (hierarquia)', () => {
    expect(conductErrorMessage(new ApiError(403, 'x', 'role_hierarchy'), 'falhou')).toContain('abaixo do seu cargo')
  })
  it('sem código conhecido, cai no padrão', () => {
    expect(conductErrorMessage(null, 'Não foi possível banir.')).toBe('Não foi possível banir.')
  })
})
