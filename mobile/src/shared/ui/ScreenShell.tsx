import { useIsFocused } from 'expo-router'
import type { ReactNode } from 'react'
import { useGoBack } from '../hooks/useGoBack'
import { ErrorBoundary } from './ErrorBoundary'
import { SheetScreen } from './sheet/sheetHost'

interface ScreenShellProps {
  /** A tela inicial: não há para onde voltar. */
  home: boolean
  children: ReactNode
}

/**
 * Em volta de cada tela do app (`screenLayout` do Stack): um erro nela não derruba as outras, e as folhas e o teclado só
 * valem para a tela da frente.
 */
export function ScreenShell({ home, children }: ScreenShellProps) {
  const goBack = useGoBack()
  return (
    <SheetScreen focused={useIsFocused()}>
      <ErrorBoundary onBack={home ? undefined : goBack}>{children}</ErrorBoundary>
    </SheetScreen>
  )
}

/** O `screenLayout` dos Stacks do app. */
export const screenShell = ({ route, children }: { route: { name: string }; children: ReactNode }) => <ScreenShell home={route.name === 'index'}>{children}</ScreenShell>
