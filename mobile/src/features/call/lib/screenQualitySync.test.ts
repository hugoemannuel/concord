import * as SecureStore from 'expo-secure-store'
import { useScreenQualityStore } from '../store/screenQualityStore'
import { bindScreenQuality } from './screenQualitySync'

// Lida ao abrir o app, antes de a loja nascer.
jest.mock('expo-secure-store', () => ({ getItem: () => '{"resolution":"720p","frameRate":15}', setItemAsync: jest.fn(() => Promise.resolve()) }))

it('manda a qualidade salva no aparelho e cada troca, e guarda a troca', () => {
  const setScreenQuality = jest.fn()
  const off = bindScreenQuality({ setScreenQuality })
  expect(setScreenQuality).toHaveBeenLastCalledWith({ resolution: '720p', frameRate: 15 })
  useScreenQualityStore.getState().choose({ resolution: 'source' })
  expect(setScreenQuality).toHaveBeenLastCalledWith({ resolution: 'source', frameRate: 15 })
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('salinha-screen-quality', '{"resolution":"source","frameRate":15}')
  off()
})
