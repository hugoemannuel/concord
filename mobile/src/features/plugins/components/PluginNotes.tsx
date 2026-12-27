import { ComputerNote } from '../../bots/components/ComputerNote'

/** Configurações → Plugins: criar e ligar uma IA (MCP), por ora, só no computador e na web. */
export function UserPluginsNote() {
  return <ComputerNote>Criar plugin e ligar uma IA à sua conta é pelo computador ou pela web, em Configurações:</ComputerNote>
}

/** Configurações do servidor → Plugins: instalar e tirar, idem. */
export function ServerPluginsNote() {
  return <ComputerNote>Instalar e tirar plugins deste servidor é pelo computador ou pela web, em Configurações do servidor, Plugins:</ComputerNote>
}
