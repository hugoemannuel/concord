import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import { transferOwnership } from '../../api/ownership'
import { useServersStore } from '../../store/serversStore'
import { TransferOwnershipSheet } from './TransferOwnershipSheet'

jest.mock('../../api/ownership', () => ({ transferOwnership: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const target = { serverId: 's1', userId: 'bia', name: 'Bia' }

describe('TransferOwnershipSheet', () => {
  beforeEach(() => useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'eu' }] }))

  it('recusada: diz por que e continua aberta', async () => {
    jest.mocked(transferOwnership).mockRejectedValueOnce(new ApiError(403, 'forbidden'))
    const onClose = jest.fn()
    await render(<TransferOwnershipSheet target={target} onClose={onClose} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Transferir' }))
    await act(async () => {})
    expect(screen.getByText('Só o dono pode transferir o servidor.')).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('transferida: deixo de ser dono na hora', async () => {
    jest.mocked(transferOwnership).mockResolvedValueOnce({ id: 's1', name: 'Sala', owner_id: 'bia' })
    const onClose = jest.fn()
    await render(<TransferOwnershipSheet target={target} onClose={onClose} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Transferir' }))
    await act(async () => {})
    expect(transferOwnership).toHaveBeenCalledWith('s1', 'bia')
    expect(useServersStore.getState().servers[0].owner_id).toBe('bia')
    expect(onClose).toHaveBeenCalled()
  })
})
