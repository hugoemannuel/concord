import { describe, expect, it } from 'vitest'
import { movePicker, openPicker, pickerKeyAction, pickerView } from './optionPicker'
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

describe('teclado da lista', () => {
  const key = (k: string): Parameters<typeof pickerKeyAction>[0] => ({
    key: k, altKey: false, ctrlKey: false, metaKey: false
  })
  const view = pickerView(openPicker('quem', 'bi'), [quem], sources)
  const noHighlight = pickerView(openPicker('quem', ''), [quem], sources)

  it('setas andam; Enter e Tab só escolhem com destaque; Esc fica para o formulário', () => {
    expect(pickerKeyAction(key('ArrowDown'), view)).toBe(1)
    expect(pickerKeyAction(key('ArrowUp'), null)).toBe(-1)
    expect(pickerKeyAction(key('Enter'), view)).toBe('pick')
    expect(pickerKeyAction(key('Enter'), noHighlight)).toBeNull()
    expect(pickerKeyAction(key('Tab'), null)).toBeNull()
    expect(pickerKeyAction(key('Escape'), view)).toBeNull()
    expect(pickerKeyAction(key('a'), view)).toBeNull()
  })

  it('anda dando a volta, e a seta abre a lista fechada', () => {
    expect(movePicker(null, quem, sources, 1)).toEqual({ name: 'quem', query: '', highlight: 0 })
    expect(movePicker(null, quem, sources, -1)?.highlight).toBe(1)
    expect(movePicker({ name: 'quem', query: '', highlight: 1 }, quem, sources, 1)?.highlight).toBe(0)
    expect(movePicker(null, { name: 't', description: '', type: 'string' }, sources, 1)).toBeNull()
  })
})
