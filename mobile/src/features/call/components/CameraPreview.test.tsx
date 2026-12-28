import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { ensureCameraPermission } from '../lib/cameraPermission'
import { useCameraPrefsStore } from '../store/cameraPrefsStore'
import { useCameraStore } from '../store/cameraStore'
import { usePublishStore } from '../store/publishStore'
import { useCameraToggle } from '../hooks/useCameraToggle'
import { CallControls } from './CallControls'
import { VideoPreview } from './VideoPreview'

jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../lib/cameraPermission', () => ({ ensureCameraPermission: jest.fn() }))
let mockPreview: { facing: string; onReady: () => void; onError: () => void }
jest.mock('../lib/livekitCameraPreview', () => ({
  CameraPreview: (props: typeof mockPreview) => {
    mockPreview = props
    return null
  }
}))

const onToggle = jest.fn()
function Harness() {
  const camera = useCameraToggle(onToggle)
  return (
    <>
      <CallControls sharing={false} onToggleCamera={camera.toggle} onLeave={jest.fn()} />
      {camera.sheet}
      <Text>chamada</Text>
    </>
  )
}
const pressCamera = () => fireEvent.press(screen.getAllByRole('button', { name: 'Ligar câmera' })[0]!)

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(ensureCameraPermission).mockResolvedValue(true)
  useCameraPrefsStore.setState({ alwaysPreview: false, facing: 'user' })
  useCameraStore.getState().reset()
  usePublishStore.getState().reset()
})

describe('prévia antes de ligar a câmera', () => {
  it('desligada, o botão liga a câmera direto', async () => {
    await render(<Harness />)
    await pressCamera()
    expect(onToggle).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Prévia do vídeo')).toBeNull()
  })

  it('ligada, mostra a prévia e só liga ao confirmar, com a câmera que eu escolhi nela', async () => {
    useCameraPrefsStore.setState({ alwaysPreview: true })
    await render(<Harness />)
    await pressCamera()
    expect(onToggle).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar câmera' }))
    expect(mockPreview.facing).toBe('environment')
    await fireEvent.press(screen.getAllByRole('button', { name: 'Ligar câmera' }).at(-1)!)
    expect(onToggle).toHaveBeenCalledTimes(1)
    expect(useCameraPrefsStore.getState().facing).toBe('environment')
    expect(screen.queryByText('Prévia do vídeo')).toBeNull()
  })

  it('sem permissão de transmitir no canal, não abre a câmera: o toque segue para o aviso', async () => {
    useCameraPrefsStore.setState({ alwaysPreview: true })
    usePublishStore.getState().set({ microphone: true, stream: false })
    await render(<Harness />)
    await pressCamera()
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})

describe('VideoPreview', () => {
  it('abrindo, pronta e com erro', async () => {
    await render(<VideoPreview />)
    expect(screen.getByText('Abrindo a câmera…')).toBeOnTheScreen()
    await act(async () => mockPreview.onReady())
    expect(screen.queryByText('Abrindo a câmera…')).toBeNull()
    await act(async () => mockPreview.onError())
    expect(screen.getByText('Não foi possível acessar a câmera.')).toBeOnTheScreen()
  })

  it('sem a permissão do Android, diz o que fazer', async () => {
    jest.mocked(ensureCameraPermission).mockResolvedValue(false)
    await render(<VideoPreview />)
    expect(screen.getByText('Permita o acesso à câmera para ver a prévia.')).toBeOnTheScreen()
  })
})
