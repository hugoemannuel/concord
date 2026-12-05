import { CHOSEN_STATUSES, isChosenStatus, presenceOfMe, presenceStatusOf } from './presenceStatus'

describe('presenceStatus', () => {
  it('as quatro escolhas na ordem do desktop', () => {
    expect(CHOSEN_STATUSES).toEqual(['online', 'idle', 'dnd', 'invisible'])
  })

  it('reconhece só os status que a pessoa escolhe', () => {
    expect(isChosenStatus('dnd')).toBe(true)
    expect(isChosenStatus('invisible')).toBe(true)
    expect(isChosenStatus('offline')).toBe(false)
    expect(isChosenStatus(undefined)).toBe(false)
  })

  it('a minha bolinha: invisível fica cinza (offline) e sem status conhecido estou online', () => {
    expect(presenceOfMe('invisible')).toBe('offline')
    expect(presenceOfMe('dnd')).toBe('dnd')
    expect(presenceOfMe(undefined)).toBe('online')
  })

  it('quem está invisível aparece offline para os outros', () => {
    expect(presenceStatusOf('invisible', true)).toBe('offline')
    expect(presenceStatusOf('idle', true)).toBe('idle')
  })
})
