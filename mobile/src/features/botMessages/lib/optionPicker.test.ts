import { pickerView } from './optionPicker'
import type { CommandOption } from './types'

const people = [
  { value: 'u1', label: 'Ana', detail: 'ana' },
  { value: 'u2', label: 'Bia', detail: 'bia' }
]
const sources = { user: people, channel: [], role: [] }
const quem: CommandOption = { name: 'quem', description: '', type: 'user' }
const cor: CommandOption = { name: 'cor', description: '', type: 'string', choices: [{ name: 'Azul', value: 'z' }] }

describe('lista do campo', () => {
  it('aberta sem texto mostra tudo; com texto, filtra', () => {
    expect(pickerView({ name: 'quem', query: '' }, [quem, cor], sources)).toEqual({ option: quem, items: people })
    expect(pickerView({ name: 'quem', query: 'bi' }, [quem, cor], sources)?.items.map((i) => i.value)).toEqual(['u2'])
    expect(pickerView({ name: 'quem', query: 'zz' }, [quem], sources)?.items).toEqual([])
  })
  it('as escolhas do bot vêm do próprio campo', () => {
    expect(pickerView({ name: 'cor', query: '' }, [quem, cor], sources)?.items).toEqual([{ value: 'z', label: 'Azul' }])
  })
  it('fechada, ou campo que não é de lista: nada', () => {
    expect(pickerView(null, [quem], sources)).toBeNull()
    expect(pickerView({ name: 'x', query: '' }, [quem], sources)).toBeNull()
    expect(pickerView({ name: 't', query: '' }, [{ name: 't', description: '', type: 'string' }], sources)).toBeNull()
  })
})
