import * as SecureStore from 'expo-secure-store'
import { useScreenQualityStore } from '../store/screenQualityStore'
import { bindScreenQuality } from './screenQualitySync'

jest.mock('expo-secure-store')

it('manda a qualidade salva no aparelho e cada troca, e guarda a troca', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue('{"resolution":"720p","frameRate":15}')
  const setScreenQuality = jest.fn()
  const off = bindScreenQuality({ setScreenQuality })
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
  expect(setScreenQuality).toHaveBeenLastCalledWith({ resolution: '720p', frameRate: 15 })
  useScreenQualityStore.getState().choose({ resolution: 'source' })
  expect(setScreenQuality).toHaveBeenLastCalledWith({ resolution: 'source', frameRate: 15 })
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('salinha-screen-quality', '{"resolution":"source","frameRate":15}')
  off()
})
