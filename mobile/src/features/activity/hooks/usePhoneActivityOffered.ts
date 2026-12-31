import { phoneActivityPort } from '../lib/phoneActivityNative'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'

/** Vale explicar a atividade do celular a esta conta: o APK sabe ler e ela não desligou os dois interruptores. */
export function usePhoneActivityOffered(userId: string | undefined): boolean {
  const on = usePhoneActivityPrefsStore((s) => Boolean(userId) && s.owner === userId && (s.prefs.games || s.prefs.music))
  return on && phoneActivityPort() !== null
}
