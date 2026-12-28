
jest.mock('../api/conduta', () => ({
  listServerRecords: jest.fn(),
  withdrawRecord: jest.fn()
}))

import { listServerRecords, withdrawRecord } from '../api/conduta'
import { useConductRecordsStore } from './conductRecordsStore'

const api = { listServerRecords: jest.mocked(listServerRecords), withdrawRecord: jest.mocked(withdrawRecord) }
const rec = (id: string, user_id = 'u1') => ({ id, user_id, action: 'ban', proof_ids: [] })

describe('conductRecordsStore', () => {
  beforeEach(() => {
    useConductRecordsStore.setState({ byServer: {} })
    api.listServerRecords.mockReset()
    api.withdrawRecord.mockReset()
  })

  it('carrega os registros do servidor', async () => {
    api.listServerRecords.mockResolvedValue([rec('r1')] as never)
    await useConductRecordsStore.getState().load('s1')
    expect(useConductRecordsStore.getState().byServer.s1).toEqual([rec('r1')])
  })

  it('retirar tira o registro da lista', async () => {
    useConductRecordsStore.setState({ byServer: { s1: [rec('r1'), rec('r2')] } as never })
    api.withdrawRecord.mockResolvedValue(undefined)
    await useConductRecordsStore.getState().withdraw('s1', 'r1')
    expect(api.withdrawRecord).toHaveBeenCalledWith('s1', 'r1')
    expect(useConductRecordsStore.getState().byServer.s1?.map((r) => r.id)).toEqual(['r2'])
  })

  it('falha ao retirar mantém a lista', async () => {
    useConductRecordsStore.setState({ byServer: { s1: [rec('r1')] } as never })
    api.withdrawRecord.mockRejectedValue(new Error('x'))
    await expect(useConductRecordsStore.getState().withdraw('s1', 'r1')).rejects.toThrow()
    expect(useConductRecordsStore.getState().byServer.s1).toHaveLength(1)
  })
})
