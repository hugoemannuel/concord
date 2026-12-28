import { useIsFocused } from 'expo-router'
import type { ReactNode } from 'react'
import { SheetScreen } from './sheet/sheetHost'

/** Em volta de cada tela do app (`screenLayout` do Stack): as folhas e o teclado só valem para a tela da frente. */
export function ScreenShell({ children }: { children: ReactNode }) {
  return <SheetScreen focused={useIsFocused()}>{children}</SheetScreen>
}
