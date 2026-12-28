import { describe, expect, it } from 'vitest'
import type { Role } from './permissions'
import { isRoleDirty, roleDraft, roleInputFor, styleEdits } from './roleEdits'

const role: Role = {
  id: 'r1',
  server_id: 's1',
  name: 'Suporte',
  color: 0x3366ff,
  position: 2,
  permissions: 8,
  hoist: false,
  is_default: false,
  mentionable: false,
  auto_assign: false
}

describe('roleDraft', () => {
  it('sem edição, o rascunho é o próprio cargo', () => {
    expect(roleDraft(role, {})).toEqual({
      name: 'Suporte',
      color: 0x3366ff,
      colorStyle: 'solid',
      colorSecondary: null,
      hoist: false,
      mentionable: false,
      autoAssign: false,
      permissions: 8
    })
  })

  it('só o que a pessoa mexeu fica por cima; o resto acompanha o cargo', () => {
    const draft = roleDraft(
      { ...role, name: 'Renomeado por outro' },
      { hoist: true, mentionable: true, autoAssign: true }
    )
    expect(draft.name).toBe('Renomeado por outro')
    expect(draft.hoist).toBe(true)
    expect(draft.mentionable).toBe(true)
    expect(draft.autoAssign).toBe(true)
  })

  it('tirar a cor (null) é uma edição, diferente de não mexer', () => {
    expect(roleDraft(role, { color: null }).color).toBeNull()
    expect(roleDraft(role, {}).color).toBe(0x3366ff)
  })

  it('cargo antigo sem o campo mentionable ou auto_assign conta como desligado', () => {
    const old = { ...role, mentionable: undefined, auto_assign: undefined }
    expect(roleDraft(old, {}).mentionable).toBe(false)
    expect(roleDraft(old, {}).autoAssign).toBe(false)
    expect(isRoleDirty(old, roleDraft(old, {}))).toBe(false)
  })
})

describe('isRoleDirty / roleInputFor', () => {
  it('rascunho igual ao cargo: nada a salvar', () => {
    const draft = roleDraft(role, {})
    expect(isRoleDirty(role, draft)).toBe(false)
    expect(roleInputFor(role, draft)).toEqual({})
  })

  it('só o que mudou vai para o servidor, com o nome aparado', () => {
    const draft = roleDraft(role, { name: '  Ajuda ', mentionable: true })
    expect(isRoleDirty(role, draft)).toBe(true)
    expect(roleInputFor(role, draft)).toEqual({ name: 'Ajuda', mentionable: true })
  })

  it('cada campo sozinho já deixa o cargo com alteração', () => {
    for (const edits of [
      { color: 0xff0000 },
      { hoist: true },
      { permissions: 9 },
      { mentionable: true },
      { autoAssign: true }
    ]) {
      expect(isRoleDirty(role, roleDraft(role, edits))).toBe(true)
    }
  })

  it('autoAssign manda auto_assign para o servidor', () => {
    expect(roleInputFor(role, roleDraft(role, { autoAssign: true }))).toEqual({
      auto_assign: true
    })
  })

  it('cor: trocar manda a cor; tirar manda clear_color', () => {
    expect(roleInputFor(role, roleDraft(role, { color: 0xff0000 }))).toEqual({ color: 0xff0000 })
    expect(roleInputFor(role, roleDraft(role, { color: null }))).toEqual({ clear_color: true })
  })

  it('exibir separado e permissões', () => {
    expect(roleInputFor(role, roleDraft(role, { hoist: true, permissions: 9 }))).toEqual({
      hoist: true,
      permissions: 9
    })
  })
})

describe('estilo da cor', () => {
  const gradient: Role = { ...role, color_style: 'gradient', color_secondary: 0xff00aa }
  const inputFor = (r: Role, edits: Parameters<typeof roleDraft>[1]): unknown =>
    roleInputFor(r, roleDraft(r, edits))

  it('escolher degradê já traz duas cores e manda as três informações', () => {
    const edits = styleEdits(roleDraft(role, {}), 'gradient')
    const input = inputFor(role, edits) as Record<string, unknown>
    expect(input).toMatchObject({ color_style: 'gradient', color: 0x3366ff })
    expect(input.color_secondary).toEqual(expect.any(Number))
    expect(input.color_secondary).not.toBe(0x3366ff)
  })

  it('degradê num cargo sem cor começa com a cor padrão', () => {
    const bare = { ...role, color: null }
    const edits = styleEdits(roleDraft(bare, {}), 'gradient')
    expect(edits.color).toEqual(expect.any(Number))
  })

  it('voltar para o degradê aproveita a segunda cor que o cargo já tem', () => {
    expect(styleEdits(roleDraft(gradient, {}), 'gradient').colorSecondary).toBe(0xff00aa)
  })

  it('mudar só uma das cores manda o degradê inteiro (sem o estilo, o servidor o desfaria)', () => {
    const whole = { color_style: 'gradient', color: 0x3366ff, color_secondary: 0xff00aa }
    expect(inputFor(gradient, { color: 1 })).toEqual({ ...whole, color: 1 })
    expect(inputFor(gradient, { colorSecondary: 2 })).toEqual({ ...whole, color_secondary: 2 })
  })

  it('holográfica só manda o estilo: as cores são do preset', () => {
    expect(inputFor(role, { colorStyle: 'holographic' })).toEqual({ color_style: 'holographic' })
  })

  it('de volta à cor lisa: a cor sozinha basta', () => {
    expect(inputFor(gradient, { colorStyle: 'solid' })).toEqual({ color: 0x3366ff })
    expect(inputFor(gradient, { colorStyle: 'solid', color: null })).toEqual({ clear_color: true })
  })

  it('ir e voltar sem mudar nada não deixa alteração a salvar', () => {
    expect(isRoleDirty(gradient, roleDraft(gradient, { colorStyle: 'gradient' }))).toBe(false)
    expect(isRoleDirty(role, roleDraft(role, { colorStyle: 'solid', colorSecondary: 5 }))).toBe(false)
  })

  it('renomear um cargo em degradê não toca na cor', () => {
    expect(inputFor(gradient, { name: 'Novo' })).toEqual({ name: 'Novo' })
  })
})
