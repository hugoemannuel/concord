import { act } from '@testing-library/react-native'
import { State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'

interface Move {
  translationX?: number
  translationY?: number
  velocityX?: number
  velocityY?: number
}

/** Arrasta um gesto pelo testID dele: encosta, anda até `move` e solta. */
export async function drag(testID: string, move: Move): Promise<void> {
  const still = { translationX: 0, translationY: 0, velocityX: 0, velocityY: 0 }
  await act(async () =>
    fireGestureHandler(getByGestureTestId(testID), [
      { state: State.BEGAN, ...still },
      { state: State.ACTIVE, ...still },
      { ...still, ...move },
      { state: State.END, ...still, ...move }
    ])
  )
}
