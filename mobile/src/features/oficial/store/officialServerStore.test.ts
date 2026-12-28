import { getOfficialServer, joinOfficialServer } from '../api/officialServer'
import { useOfficialServerStore } from './officialServerStore'

jest.mock('../api/officialServer', () => ({ getOfficialServer: jest.fn(), joinOfficialServer: jest.fn(), answerOfficialIntro: jest.fn() }))

const store = () => useOfficialServerStore.getState()
/** Uma leitura que só responde quando o teste manda. */
function slowLoad(): (server: unknown) => void {
  let reply: (server: unknown) => void = () => {}
  jest.mocked(getOfficialServer).mockReturnValue(new Promise((resolve) => (reply = resolve as never)))
  return (server) => reply(server)
}

beforeEach(() => store().reset())

it('sem resposta, segue como se não houvesse janela', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {})
  jest.mocked(getOfficialServer).mockRejectedValue(new Error('fora do ar'))
  await store().load()
  expect(store()).toMatchObject({ server: null, checked: true })
})

it('a resposta que chega depois de sair da conta não vale para a próxima', async () => {
  const reply = slowLoad()
  const loading = store().load()
  store().reset()
  reply({ server_id: 's1', intro_pending: true })
  await loading
  expect(store()).toMatchObject({ server: null, checked: false })
})

it('entrar vence a leitura que já estava a caminho', async () => {
  const reply = slowLoad()
  jest.mocked(joinOfficialServer).mockResolvedValue({ server_id: 's1', is_member: true } as never)
  const loading = store().load()
  await store().join()
  reply({ server_id: 's1', is_member: false })
  await loading
  expect(store().server?.is_member).toBe(true)
})
