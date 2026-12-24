import { describe, expect, it } from 'vitest'
import { openPicker, pickerView } from './optionPicker'
import type { CommandOption } from './types'

const people = [
  { value: 'u1', label: 'Ana', detail: 'ana' },
  { value: 'u2', label: 'Bia', detail: 'bia' }
]
const sources = { user: people, channel: [], role: [] }
const quem: CommandOption = { name: 'quem', description: '', type: 'user' }
const cor: CommandOption = { name: 'cor', description: '', type: 'string', choices: [{ name: 'Azul', value: 'z' }] }

describe('lista do campo', () => {
  it('aberta sem texto mostra tudo e não destaca nada: Tab e Enter não escolhem sem querer', () => {
    expect(pickerView(openPicker('quem', ''), [quem, cor], sources)).toMatchObject({
      option: quem, highlight: -1, items: people
    })
  })
  it('com texto, filtra e destaca o primeiro', () => {
    const view = pickerView(openPicker('quem', 'bi'), [quem, cor], sources)
    expect(view?.items.map((i) => i.value)).toEqual(['u2'])
    expect(view?.highlight).toBe(0)
  })
  it('nada encontrado: sem destaque', () => {
    expect(pickerView(openPicker('quem', 'zz'), [quem], sources)).toMatchObject({ items: [], highlight: -1 })
  })
  it('as escolhas do bot vêm do próprio campo; o destaque da pessoa vale', () => {
    expect(pickerView({ ...openPicker('cor', ''), highlight: 0 }, [quem, cor], sources)).toMatchObject({
      items: [{ value: 'z', label: 'Azul' }], highlight: 0
    })
  })
  it('fechada, ou campo que não é de lista: nada', () => {
    expect(pickerView(null, [quem], sources)).toBeNull()
    expect(pickerView(openPicker('x', ''), [quem], sources)).toBeNull()
    expect(pickerView(openPicker('t', ''), [{ name: 't', description: '', type: 'string' }], sources)).toBeNull()
  })
})
