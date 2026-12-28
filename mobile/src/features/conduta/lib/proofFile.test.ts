import { File } from 'expo-file-system'
import { refreshSession } from '../../../shared/api/client'
import { bindSession } from '../../../shared/api/session'
import { fetchProof } from './proofFile'

jest.mock('../../../shared/api/client', () => ({ refreshSession: jest.fn() }))
jest.mock('expo-file-system', () => {
  const deleted: string[] = []
  const File = Object.assign(
    jest.fn().mockImplementation((_dir: unknown, name: string) => ({ uri: `file:///cache/provas/${name}`, exists: true, delete: () => void deleted.push(name) })),
    { downloadFileAsync: jest.fn(), deleted }
  )
  return { File, Directory: jest.fn().mockImplementation(() => ({ create: jest.fn() })), Paths: { cache: {} } }
})

const download = jest.mocked(File.downloadFileAsync)
const deleted = (File as unknown as { deleted: string[] }).deleted
const headers = (call: number) => (download.mock.calls[call][2] as { headers: Record<string, string> }).headers
let accessToken = 'velho'

beforeEach(() => {
  jest.clearAllMocks()
  deleted.length = 0
  accessToken = 'velho'
  bindSession({ tokens: () => ({ accessToken, refreshToken: 'r' }), userId: () => 'u1', setTokens: jest.fn(), expire: jest.fn() })
  jest.mocked(refreshSession).mockImplementation(async () => {
    accessToken = 'novo'
    return 'ok'
  })
})

describe('fetchProof', () => {
  it('baixa a imagem com o token, pela rota do servidor, e apaga quando sai da tela', async () => {
    download.mockResolvedValue({} as never)
    const proof = await fetchProof('s1', 'p1')
    expect(download.mock.calls[0][0]).toMatch(/\/servers\/s1\/conduta\/provas\/p1$/)
    expect(headers(0)).toEqual({ Authorization: 'Bearer velho' })
    expect(proof.uri).toMatch(/^file:\/\/\/cache\/provas\//)
    proof.discard()
    expect(deleted).toHaveLength(1)
  })

  it('token vencido: renova e tenta de novo uma vez', async () => {
    download.mockRejectedValueOnce(new Error('Unable to download a file: response has status: 401')).mockResolvedValue({} as never)
    await fetchProof('s1', 'p1')
    expect(headers(1)).toEqual({ Authorization: 'Bearer novo' })
  })

  it('sem permissão, ou renovação recusada, vira erro e não deixa nada no aparelho', async () => {
    download.mockRejectedValue(new Error('Unable to download a file: response has status: 404'))
    await expect(fetchProof('s1', 'p1')).rejects.toThrow('404')
    expect(refreshSession).not.toHaveBeenCalled()
    jest.mocked(refreshSession).mockResolvedValue('rejected')
    download.mockRejectedValue(new Error('status: 401'))
    await expect(fetchProof('s1', 'p1')).rejects.toThrow('401')
    expect(deleted).toHaveLength(2)
  })
})
