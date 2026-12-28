import * as SecureStore from 'expo-secure-store'
import { readSeenVersion, SEEN_VERSION_KEY, writeSeenVersion } from './seenVersion'

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }))

beforeEach(() => jest.resetAllMocks())

it('lê e grava a última versão vista', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue('0.8.22')
  expect(await readSeenVersion()).toBe('0.8.22')
  await writeSeenVersion('0.8.24')
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(SEEN_VERSION_KEY, '0.8.24')
})

it('armazenamento com erro: conta como nunca vista e gravar não derruba o app', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {})
  jest.mocked(SecureStore.getItemAsync).mockRejectedValue(new Error('x'))
  jest.mocked(SecureStore.setItemAsync).mockRejectedValue(new Error('x'))
  expect(await readSeenVersion()).toBeNull()
  await expect(writeSeenVersion('1.0.0')).resolves.toBeUndefined()
  log.mockRestore()
})
