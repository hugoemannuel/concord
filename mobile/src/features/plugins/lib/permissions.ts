// Porte do desktop (frontend/src/renderer/src/features/plugins/lib/permissions.ts), só com o que as telas do app mostram.

/** O que uma ficha pode pedir (backend/internal/plugin/permissions.go), na ordem em que aparece. */
export const PLUGIN_PERMISSIONS = ['contexto', 'mensagens.ler', 'mensagens.enviar', 'armazenamento', 'avisos', 'internet'] as const

export type PluginPermission = (typeof PLUGIN_PERMISSIONS)[number]

/** Como cada permissão aparece para quem vai aceitar. */
export const PERMISSION_INFO: Record<PluginPermission, { title: string; description: string }> = {
  contexto: { title: 'Saber quem você é e onde está', description: 'Seu nome, o nome do canal e o do servidor.' },
  'mensagens.ler': {
    title: 'Ver as mensagens novas do canal',
    description: 'Só as que chegarem no canal em que você abriu o plugin, enquanto ele estiver aberto.'
  },
  'mensagens.enviar': { title: 'Mandar mensagem em seu nome', description: 'O app mostra o texto e pergunta antes de cada envio.' },
  armazenamento: { title: 'Guardar dados neste servidor', description: 'O que ele guarda para o servidor pode ser visto por quem usa o plugin aqui.' },
  avisos: { title: 'Mostrar avisos no app', description: 'Um aviso rápido, com o nome do plugin.' },
  internet: { title: 'Acessar a internet', description: 'Outros sites podem receber o que o plugin sabe e ver o seu endereço IP.' }
}

export function isPluginPermission(value: string): value is PluginPermission {
  return (PLUGIN_PERMISSIONS as readonly string[]).includes(value)
}
