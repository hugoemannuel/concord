import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { DEFAULT_PROFILE_THEME, type ProfileTheme } from '../../../../profile/lib/profileTheme'
import { EffectControls } from './EffectControls'

let current: ProfileTheme
function Editor({ start }: { start: Partial<ProfileTheme> }) {
  const [value, setValue] = useState<ProfileTheme>({ ...DEFAULT_PROFILE_THEME, effect: 'snow', ...start })
  current = value
  return <EffectControls value={value} onChange={setValue} />
}

describe('cores do efeito do cartão', () => {
  it('"Duas cores" pede a segunda; "Arco-íris" não pede nenhuma; a cor original desfaz tudo', async () => {
    await render(<Editor start={{}} />)
    expect(screen.queryByRole('button', { name: 'Usar a cor original' })).toBeNull()
    await fireEvent.press(screen.getByRole('radio', { name: 'Duas cores' }))
    expect(screen.getByRole('button', { name: 'Segunda cor' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'Arco-íris' }))
    expect(screen.queryByRole('button', { name: 'Cor do efeito' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Usar a cor original' }))
    expect(current).toMatchObject({ effect_palette: 'single', effect_color: '' })
  })
})
