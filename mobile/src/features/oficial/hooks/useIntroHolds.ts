import { useOfficialServerStore } from '../store/officialServerStore'

/** No servidor oficial, as boas-vindas esperam a janela da primeira abertura (ou saber que ela não vem). */
export function useIntroHolds(server: { official?: boolean } | undefined): boolean {
  const waiting = useOfficialServerStore((s) => !s.checked || Boolean(s.server?.intro_pending))
  return Boolean(server?.official) && waiting
}
