import Constants from 'expo-constants'

/** Quando este app foi montado (carimbado pelo app.config.ts), ou null se não houver. */
export function buildDate(): string | null {
  const builtAt: unknown = Constants.expoConfig?.extra?.builtAt
  return typeof builtAt === 'string' ? builtAt : null
}
