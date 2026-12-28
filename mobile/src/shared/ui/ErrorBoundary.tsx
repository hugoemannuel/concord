import { Component, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { reportAppError } from '../lib/errorSink'
import { colors, fontSize, spacing } from '../theme/tokens'
import { Button } from './Button'

interface Props {
  children: ReactNode
  /** Sair do que quebrou; sem ele, só dá para tentar de novo. */
  onBack?: () => void
}

interface State {
  failed: boolean
}

/** Erro inesperado de renderização: no lugar do que quebrou, tentar de novo e voltar, em vez de fechar o app. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  // Só o erro vai ao relatório: nada de componentStack, props ou estado (ADR 0068).
  componentDidCatch(error: unknown): void {
    reportAppError(error, 'tela')
  }

  private retry = (): void => this.setState({ failed: false })

  render() {
    const { children, onBack } = this.props
    if (!this.state.failed) return children
    return (
      <View style={styles.container}>
        <Text accessibilityRole="alert" style={styles.title}>
          Algo deu errado
        </Text>
        <Button title="Tentar de novo" onPress={this.retry} />
        {onBack ? <Button title="Voltar" variant="secondary" onPress={onBack} /> : null}
      </View>
    )
  }
}

const styles = StyleSheet.create({
  // flexGrow, e não flex: dentro de uma folha a altura vem do conteúdo.
  container: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.lg },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center' }
})
