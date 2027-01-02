import { useIsFocused } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { BackStepsContext } from '../hooks/useBackPress'
import { useGoBack } from '../hooks/useGoBack'
import { createBackSteps } from '../lib/backSteps'
import { backTargetOf, swipesBack } from '../lib/swipeBack'
import { ErrorBoundary } from './ErrorBoundary'
import { SheetScreen } from './sheet/sheetHost'
import { SwipeAction } from './SwipeAction'

interface ScreenShellProps {
  /** O nome da rota; "index" é a tela inicial, que não tem para onde voltar. */
  route: string
  children: ReactNode
}

/**
 * Em volta de cada tela do app (`screenLayout` do Stack): um erro nela não derruba as outras, as folhas e o teclado só
 * valem para a tela da frente, e arrastar para a direita volta, passando pelo que a tela segura (rascunho por salvar).
 */
export function ScreenShell({ route, children }: ScreenShellProps) {
  const goBack = useGoBack(backTargetOf(route))
  const [steps] = useState(createBackSteps)
  const swiped = (): void => {
    if (!steps.run()) goBack()
  }
  const screen = <ErrorBoundary onBack={route === 'index' ? undefined : goBack}>{children}</ErrorBoundary>
  return (
    <SheetScreen focused={useIsFocused()}>
      <BackStepsContext value={steps}>
        {swipesBack(route) ? (
          <SwipeAction direction="right" icon="arrow-back" onTrigger={swiped} testID={`voltar-${route}`} style={styles.fill}>
            {screen}
          </SwipeAction>
        ) : (
          screen
        )}
      </BackStepsContext>
    </SheetScreen>
  )
}

/** O `screenLayout` dos Stacks do app. */
export const screenShell = ({ route, children }: { route: { name: string }; children: ReactNode }) => <ScreenShell route={route.name}>{children}</ScreenShell>

const styles = StyleSheet.create({ fill: { flex: 1 } })
