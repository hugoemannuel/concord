import { useRef } from 'react'
import type { GestureResponderEvent, ViewProps } from 'react-native'
import { gestureView, readTouches, type CropView, type Grip, type Size, type Touches } from '../lib/crop/cropMath'

type GestureProps = Pick<ViewProps, 'onStartShouldSetResponder' | 'onMoveShouldSetResponder' | 'onResponderGrant' | 'onResponderMove' | 'onResponderTerminationRequest'>

const touchesOf = ({ nativeEvent }: GestureResponderEvent): Touches => readTouches(nativeEvent.touches)

/**
 * Arrastar com um dedo e ampliar com dois no "Editar imagem". Pelo sistema de toque do React Native, que vale
 * dentro de um Modal. Pôr ou tirar um dedo recomeça a conta dali: a imagem não pula.
 */
export function useCropGesture(natural: Size, frame: Size, view: CropView, onView: (view: CropView) => void): GestureProps {
  const grip = useRef<Grip | null>(null)
  return {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderGrant: (event) => {
      grip.current = { touches: touchesOf(event), view }
      return true
    },
    onResponderMove: (event) => {
      const touches = touchesOf(event)
      if (grip.current?.touches.count !== touches.count) grip.current = { touches, view }
      else onView(gestureView(natural, frame, grip.current, touches))
    },
    onResponderTerminationRequest: () => false
  }
}
