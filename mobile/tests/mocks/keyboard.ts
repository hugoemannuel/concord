import { act } from '@testing-library/react-native'
import { DeviceEventEmitter } from 'react-native'

/** Janela de 400 x 800 dp. No Jest as Views não têm posição: aqui se diz onde a View medida está na janela. */
const WINDOW = { width: 400, height: 800 }

type Measured = (x: number, y: number, width: number, height: number) => void

export function placeViews(y: number, height = WINDOW.height - y): void {
  const native = jest.requireActual<{ default: { measureInWindow: jest.Mock } }>('@react-native/jest-preset/jest/MockNativeMethods').default
  native.measureInWindow.mockImplementation((done: Measured) => done(0, y, WINDOW.width, height))
}

const emit = (event: string, screenY: number) =>
  act(async () => void DeviceEventEmitter.emit(event, { endCoordinates: { screenX: 0, screenY, width: WINDOW.width, height: WINDOW.height - screenY } }))

/** O teclado abre e ocupa a janela de `top` para baixo. */
export const showKeyboard = (top: number): Promise<void> => emit('keyboardDidShow', top)
export const hideKeyboard = (): Promise<void> => emit('keyboardDidHide', WINDOW.height)
