import { fireEvent, render, screen } from '@testing-library/react-native'
import { fetchProof } from '../lib/proofFile'
import { ProofList } from './ProofThumb'

jest.mock('expo-secure-store', () => ({ getItem: () => null }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../lib/proofFile', () => ({ fetchProof: jest.fn() }))

it('a prova amplia, sem copiar, salvar nem compartilhar: ela só existe no aparelho com a tela aberta', async () => {
  const discard = jest.fn()
  jest.mocked(fetchProof).mockResolvedValue({ uri: 'file:///cache/provas/p1', discard })
  const { unmount } = await render(<ProofList serverId="s1" proofIds={['p1']} />)
  await fireEvent.press(await screen.findByRole('button', { name: 'Ampliar prova 1' }))
  expect(screen.getByLabelText('Prova 1')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Fechar' })).toBeOnTheScreen()
  for (const name of ['Copiar imagem', 'Salvar imagem', 'Compartilhar imagem']) expect(screen.queryByRole('button', { name })).toBeNull()
  await unmount()
  expect(discard).toHaveBeenCalledTimes(1)
})
