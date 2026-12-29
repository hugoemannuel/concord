// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/bridge/sendConsent.ts): aqui o aparelho guarda no expo-secure-store.
import * as SecureStore from 'expo-secure-store'

// "Sempre permitir" o envio de mensagens de um plugin: fica neste aparelho, por
// conta e por versão. O autor publicou outra, a pessoa volta a confirmar.

export interface SendConsentKey {
  userId: string
  pluginId: string
  version: number
}

const storageKey = (userId: string): string => `salinha.plugins-envio.${userId}`

function read(userId: string): Record<string, number> {
  try {
    const raw: unknown = JSON.parse(SecureStore.getItem(storageKey(userId)) ?? '{}')
    return raw && typeof raw === 'object' ? (raw as Record<string, number>) : {}
  } catch {
    return {}
  }
}

export function sendAlwaysAllowed({ userId, pluginId, version }: SendConsentKey): boolean {
  return read(userId)[pluginId] === version
}

export function allowSendAlways({ userId, pluginId, version }: SendConsentKey): void {
  try {
    SecureStore.setItem(storageKey(userId), JSON.stringify({ ...read(userId), [pluginId]: version }))
  } catch {
    // Sem armazenamento: volta a perguntar na próxima.
  }
}

/** O texto chama o canal inteiro? Aí a pessoa confirma sempre. */
export function mentionsEveryone(text: string): boolean {
  return /(^|[^\w@])@(all|here|everyone)(?![\w-])/i.test(text)
}
