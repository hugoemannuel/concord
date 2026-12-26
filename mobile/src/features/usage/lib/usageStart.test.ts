import { AppState } from 'react-native'
import { useCameraStore } from '../../call/store/cameraStore'
import { postUsage } from '../api/usage'
import { startUsage, touchedApp } from './usageStart'

jest.mock('../api/usage', () => ({ postUsage: jest.fn(async () => undefined) }))
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.5.0' } } }))

const post = jest.mocked(postUsage)
let background: (state: 'background') => void = () => undefined

beforeEach(() => {
  post.mockClear()
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    background = listener as typeof background
    return { remove: jest.fn() } as never
  })
})

it('toque e câmera viram um envio só, na hora em que o app sai da frente', async () => {
  const stop = startUsage()
  touchedApp()
  touchedApp()
  useCameraStore.getState().setOn(true)
  useCameraStore.getState().setOn(false)
  background('background')
  await Promise.resolve()
  await Promise.resolve()
  expect(post).toHaveBeenCalledTimes(1)
  expect(post).toHaveBeenCalledWith({ platform: 'android', app_version: '0.5.0', minutes: 1, age_s: 0, uses: { camera: 1 } })
  stop()
})

it('depois do logout, tocar não conta', async () => {
  startUsage()()
  touchedApp()
  background('background')
  await Promise.resolve()
  expect(post).not.toHaveBeenCalled()
})
