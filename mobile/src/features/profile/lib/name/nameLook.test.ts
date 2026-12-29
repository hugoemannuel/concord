import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { NAME_EFFECTS, NAME_FONTS, resolveNameStyle } from '../nameStyle'
import { NAME_FONT_FILES } from './nameFonts'
import { bandsOf, nameEndRoom, nameLook, withRoleColors } from './nameLook'
import { glitchX, pulseOpacity, typingShift, waveLift } from './nameMotion'

describe('nameLook', () => {
  it('todo efeito tem um desenho próprio e só o Sólido é texto comum', () => {
    const plain = NAME_EFFECTS.filter(({ id, minColors }) => {
      const look = nameLook(resolveNameStyle({ font: 'default', effect: id, colors: ['#112233', '#445566'].slice(0, minColors) }))
      return look.kind === 'still' && !look.stops && !look.shadow && !look.copies
    })
    expect(plain.map((e) => e.id)).toEqual(['solid'])
  })

  it('a cor do cargo só entra no estilo sem cor nem efeito', () => {
    const plain = nameLook(resolveNameStyle(null))
    expect(withRoleColors(plain, ['#ff0000'])).toEqual({ kind: 'still', color: '#ff0000' })
    expect(withRoleColors(plain, ['#ff0000', '#0000ff'])).toMatchObject({ stops: [[0, '#ff0000'], [1, '#0000ff']] })
    const colored = nameLook({ font: 'default', effect: 'solid', colors: ['#00ff00'] })
    expect(withRoleColors(colored, ['#ff0000'])).toBe(colored)
    const rainbow = nameLook({ font: 'default', effect: 'rainbow', colors: [] })
    expect(withRoleColors(rainbow, ['#ff0000'])).toBe(rainbow)
  })

  it('fonte decorativa e sombra para a direita ganham espaço no fim', () => {
    expect(nameEndRoom({ font: 'default', effect: 'neon', colors: [] })).toBe(0)
    expect(nameEndRoom({ font: 'sakura', effect: 'solid', colors: [] })).toBeGreaterThan(0)
    expect(nameEndRoom({ font: 'default', effect: 'pop', colors: [] })).toBeGreaterThan(0)
  })

  it('as fatias cobrem o nome de ponta a ponta e o texto fica no lugar em todas', () => {
    const bands = bandsOf([
      [0, '#fff'],
      [0.25, '#000']
    ])
    expect(bands).toEqual([
      { top: '0%', height: '25%', innerTop: '0%', innerHeight: '400%', color: '#fff' },
      { top: '25%', height: '75%', innerTop: '-33.33%', innerHeight: '133.33%', color: '#000' }
    ])
  })
})

describe('fontes do nome', () => {
  it('toda fonte escolhível tem arquivo no app', () => {
    expect(Object.keys(NAME_FONT_FILES).sort()).toEqual(
      NAME_FONTS.map((f) => f.id)
        .filter((id) => id !== 'default')
        .sort()
    )
    expect(existsSync(join(__dirname, '../../../../../assets/fonts/nome/OFL.txt'))).toBe(true)
  })
})

describe('movimento', () => {
  it('as tabelas andam sempre para a frente no tempo', () => {
    for (const { inputRange } of [pulseOpacity, glitchX(1), waveLift(3, 16), typingShift(5, 80)]) {
      expect(inputRange.every((t, i) => i === 0 || t >= inputRange[i - 1])).toBe(true)
    }
  })

  it('Digitando: começa escondido e termina com o nome inteiro à mostra', () => {
    const { outputRange } = typingShift(4, 80)
    expect(outputRange[0]).toBe(-80)
    expect(Math.abs(outputRange.at(-1)!)).toBe(0)
  })
})
