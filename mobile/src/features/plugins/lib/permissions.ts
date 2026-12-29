// Cópia do desktop (frontend/src/renderer/src/features/plugins/lib/permissions.ts): mantenha os dois iguais.
import type { ServerPlugin } from '../api/plugins'

/** O que uma ficha pode pedir (backend/internal/plugin/permissions.go), na ordem em que aparece. */
export const PLUGIN_PERMISSIONS = [
  'contexto',
  'mensagens.ler',
  'mensagens.enviar',
  'armazenamento',
  'avisos',
  'internet'
] as const

export type PluginPermission = (typeof PLUGIN_PERMISSIONS)[number]

export interface PermissionInfo {
  title: string
  description: string
}

/** Como cada permissão aparece para quem vai aceitar. */
export const PERMISSION_INFO: Record<PluginPermission, PermissionInfo> = {
  contexto: {
    title: 'Saber quem você é e onde está',
    description: 'Seu nome, o nome do canal e o do servidor.'
  },
  'mensagens.ler': {
    title: 'Ver as mensagens novas do canal',
    description: 'Só as que chegarem no canal em que você abriu o plugin, enquanto ele estiver aberto.'
  },
  'mensagens.enviar': {
    title: 'Mandar mensagem em seu nome',
    description: 'O app mostra o texto e pergunta antes de cada envio.'
  },
  armazenamento: {
    title: 'Guardar dados neste servidor',
    description: 'O que ele guarda para o servidor pode ser visto por quem usa o plugin aqui.'
  },
  avisos: { title: 'Mostrar avisos no app', description: 'Um aviso rápido, com o nome do plugin.' },
  internet: {
    title: 'Acessar a internet',
    description: 'Outros sites podem receber o que o plugin sabe e ver o seu endereço IP.'
  }
}

export function isPluginPermission(value: string): value is PluginPermission {
  return (PLUGIN_PERMISSIONS as readonly string[]).includes(value)
}

type Consent = Pick<ServerPlugin, 'source' | 'enabled' | 'permissions' | 'granted'>

/** Permissões da ficha que a pessoa ainda não aceitou (uma versão nova pode pedir mais). */
export function missingPermissions(p: Consent): PluginPermission[] {
  return p.permissions.filter((x) => !p.granted.includes(x))
}

/**
 * Precisa perguntar antes de ligar ou abrir? Os por URL aprovados sem permissão
 * nenhuma ligam direto, como sempre foi.
 */
export function needsConsent(p: Consent): boolean {
  if (missingPermissions(p).length > 0) return true
  return p.source === 'hosted' && !p.enabled
}

/** Pode abrir? Pergunta só quando a versão no ar pede algo que a pessoa não aceitou. */
export async function mayOpen<T extends Consent>(p: T, ask: (p: T) => Promise<boolean>): Promise<boolean> {
  return missingPermissions(p).length === 0 || ask(p)
}

/** O que a ponte libera: o que a ficha pede e a pessoa aceitou. */
export function effectivePermissions(p: Consent): PluginPermission[] {
  return p.permissions.filter((x) => p.granted.includes(x))
}
