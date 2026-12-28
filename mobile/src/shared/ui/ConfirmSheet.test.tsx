import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ConfirmSheet } from './ConfirmSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const setup = async (onConfirm: () => Promise<void>) => {
  const onClose = jest.fn()
  await render(
    <ConfirmSheet title="Sair do grupo" confirmLabel="Sair" onConfirm={onConfirm} onClose={onClose}>
      Quer sair?
    </ConfirmSheet>
  )
  return { onClose, confirm: () => fireEvent.press(screen.getByRole('button', { name: 'Sair' })) }
}

describe('ConfirmSheet', () => {
  it('trava enquanto roda e fecha quando termina', async () => {
    let finish = (): void => {}
    const { onClose, confirm } = await setup(() => new Promise<void>((resolve) => (finish = resolve)))
    await confirm()
    expect(screen.getByRole('button', { name: 'Aguarde…' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull()
    await act(async () => finish())
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  // Regressão: a falha deixava a folha presa em "Aguarde…", sem fechar por nenhum caminho.
  it('falhou: destrava, diz e deixa tentar de novo ou cancelar', async () => {
    const onConfirm = jest.fn().mockRejectedValueOnce(new Error('fora')).mockResolvedValueOnce(undefined)
    const { onClose, confirm } = await setup(onConfirm)
    await confirm()
    expect(screen.getByText('Não foi possível concluir. Tente de novo.')).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled()
    await confirm()
    expect(onConfirm).toHaveBeenCalledTimes(2)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
