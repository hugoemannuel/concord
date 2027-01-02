import { phoneActivityPort } from '../lib/phoneActivityNative'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'

/** Falta convidar esta conta: o APK sabe ler a atividade, ela não desligou o interruptor e ainda não respondeu. */
export function usePhoneActivityOffered(userId: string | undefined): boolean {
  const on = usePhoneActivityPrefsStore((s) => Boolean(userId) && s.owner === userId && !s.prefs.told && s.prefs.games)
  return on && phoneActivityPort() !== null
}
