import { useEffect } from 'react'
import { useBoasVindasStore } from '../store/boasVindasStore'

/** Ao abrir um servidor (ou um canal dele): lê as boas-vindas e abre a tela se falta alguma coisa. */
export function useWelcomeLoad(serverId: string | undefined): void {
  useEffect(() => {
    // Sem resposta, o servidor continua usável: quem barra quem não aceitou é ele.
    if (serverId) void useBoasVindasStore.getState().load(serverId).catch(() => undefined)
  }, [serverId])
}
