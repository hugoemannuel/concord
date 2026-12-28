import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button } from './Button'
import { FootHost, PinToFoot } from './PinnedFoot'

function Counter() {
  const [count, setCount] = useState(0)
  return (
    <PinToFoot>
      <Button title={`Salvar ${count}`} onPress={() => setCount(count + 1)} />
    </PinToFoot>
  )
}
const page = (open: boolean) => (
  <View testID="tela">
    <FootHost>
      <View testID="rola">{open ? <Counter /> : <Text>nada mudou</Text>}</View>
    </FootHost>
  </View>
)

describe('PinToFoot', () => {
  // Regressão: a barra de salvar ficava no fim da lista, fora da vista de quem mudou algo no topo.
  it('a barra sai do conteúdo que rola, continua atualizada e some com quem a pôs', async () => {
    const { rerender } = await render(page(true))
    expect(screen.getByTestId('rola')).toBeEmptyElement()
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar 0' }))
    expect(screen.getByRole('button', { name: 'Salvar 1' })).toBeOnTheScreen()
    await rerender(page(false))
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('fora de uma tela com pé, fica no lugar', async () => {
    await render(<Counter />)
    expect(screen.getByRole('button', { name: 'Salvar 0' })).toBeOnTheScreen()
  })
})
