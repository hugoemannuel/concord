import { useEffect } from 'react'
import { startServerRailSync } from '../lib/serverRailSync'

/** Carrega e mantém em dia o que a barra de servidores mostra, enquanto ela está montada. */
export function useServerRailSync(): void {
  useEffect(() => startServerRailSync(), [])
}
