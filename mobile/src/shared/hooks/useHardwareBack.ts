import { useIsFocused } from 'expo-router'
import { useBackPress } from './useBackPress'

/**
 * O Voltar do Android (e o voltar com o dedo) enquanto esta tela está na frente. `onBack` devolve true quando já
 * resolveu (a tela fica) e false para deixar o app voltar como sempre. Com uma folha aberta, quem recebe o Voltar é ela
 * (`shared/ui/sheet`).
 */
export function useHardwareBack(onBack: () => boolean): void {
  useBackPress(onBack, useIsFocused())
}
