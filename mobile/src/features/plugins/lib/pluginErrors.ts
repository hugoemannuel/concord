// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/pluginErrors.ts): só o aviso na tela muda.
import { showToast } from '../../../shared/store/toastStore'
import { permissionError } from '../../servers/lib/permissions'

const FALLBACK = 'Não foi possível concluir a ação.'

const MESSAGES: Record<string, string> = {
  invalid_name: 'O nome deve ter de 1 a 40 letras.',
  invalid_description: 'A descrição deve ter de 1 a 120 letras.',
  invalid_html: 'O código está vazio ou passa de 512 KB.',
  plugin_limit: 'Você já tem 10 plugins. Apague um para criar outro.',
  not_found: 'Este plugin não existe mais ou não está disponível para você.',
  removed: 'Este plugin foi tirado do ar pelo time da Salinha.',
  not_hosted: 'Este plugin fica no endereço do autor e não pode ser editado por aqui.',
  version_changed: 'O autor mandou outra versão. Abra a nova antes de decidir.',
  already_reported: 'Você já denunciou este plugin. O time vai olhar.',
  own_plugin: 'Este plugin é seu.',
  note_required: 'Escreva o motivo.',
  invalid_note: 'O motivo pode ter até 500 letras.',
  invalid_report: 'Os detalhes podem ter até 500 letras.'
}

const codeOf = (err: unknown): string | undefined => {
  const code = (err as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : undefined
}

/** Só texto do app: nunca a mensagem crua do backend. */
export function pluginErrorText(err: unknown): string {
  if ((err as { status?: unknown } | null)?.status === 429) return 'Muitos pedidos seguidos. Espere um pouco.'
  const code = codeOf(err)
  return MESSAGES[code ?? ''] ?? permissionError(code, FALLBACK)
}

/** Roda a ação; se falhar, mostra o erro e devolve undefined em vez de estourar. */
export async function orToast<T>(action: () => Promise<T>): Promise<T | undefined> {
  try {
    return await action()
  } catch (err) {
    showToast(pluginErrorText(err), 'error')
    return undefined
  }
}
