import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { MIN_TOUCH } from '../theme/tokens'
import { Button } from './Button'
import { IconButton } from './IconButton'
import { MenuItem } from './MenuItem'
import { SelectField } from './SelectField'
import { SwitchRow } from './SwitchRow'
import { TextLink } from './TextLink'

const noop = (): void => {}

describe('alvos de toque', () => {
  it('todo componente de toque tem 48 dp de altura, contando a folga em volta', async () => {
    await render(
      <>
        <Button title="Salvar" onPress={noop} />
        <IconButton icon="close" label="Fechar" onPress={noop} />
        <MenuItem icon="copy" label="Copiar" onPress={noop} />
        <TextLink title="Saiba mais" onPress={noop} />
        <SelectField label="Fuso" options={[]} value={null} onChange={noop} />
      </>
    )
    const targets = [
      screen.getByRole('button', { name: 'Salvar' }),
      screen.getByRole('button', { name: 'Fechar' }),
      screen.getByRole('menuitem', { name: 'Copiar' }),
      screen.getByRole('link', { name: 'Saiba mais' }),
      screen.getByRole('button', { name: 'Fuso: ' })
    ]
    for (const target of targets) {
      const { minHeight, height } = StyleSheet.flatten(target.props.style)
      expect(minHeight ?? height).toBeGreaterThanOrEqual(MIN_TOUCH)
      expect((minHeight ?? height) + 2 * target.props.hitSlop).toBeGreaterThanOrEqual(48)
    }
  })

  // Regressão: só o interruptor respondia, e o toque no texto da linha não fazia nada.
  it('SwitchRow: tocar em qualquer lugar da linha muda; travada, não', async () => {
    const onChange = jest.fn()
    const { rerender } = await render(<SwitchRow title="Sons" description="Toca ao chegar mensagem" value={false} onChange={onChange} />)
    await fireEvent.press(screen.getByText('Toca ao chegar mensagem'))
    expect(onChange).toHaveBeenCalledWith(true)
    // Para o leitor de tela continua sendo um interruptor só.
    expect(screen.getByRole('switch', { name: 'Sons' })).not.toBeChecked()
    expect(screen.queryByRole('button')).toBeNull()
    await rerender(<SwitchRow title="Sons" value={false} onChange={onChange} disabled />)
    await fireEvent.press(screen.getByText('Sons'))
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
