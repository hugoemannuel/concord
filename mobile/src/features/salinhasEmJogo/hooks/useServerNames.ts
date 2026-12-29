import { useMemo } from 'react'
import { useServersStore } from '../../servers/store/serversStore'

/** O nome de um servidor meu, para os botões ("Aceitar desafio pelo Clã"). */
export function useServerNames(): (id: string) => string {
  const servers = useServersStore((s) => s.servers)
  return useMemo(() => {
    const names = new Map(servers.map((s) => [s.id, s.name]))
    return (id) => names.get(id) ?? 'seu servidor'
  }, [servers])
}
