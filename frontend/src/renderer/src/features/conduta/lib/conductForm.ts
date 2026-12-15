import { actionErrorMessage } from '../../servers/lib/permissionErrors'

/** Má conduta (cria o registro com provas) ou outro motivo (como sempre foi). */
export type ReasonKind = 'conduct' | 'other'

export interface ConductDraft {
  /** null = ainda não escolheu (a escolha é obrigatória, sem padrão). */
  kind: ReasonKind | null
  reason: string
  proofs: File[]
}

export const MAX_REASON = 512
export const MAX_PROOFS = 4
export const MAX_PROOF_BYTES = 5 * 1024 * 1024
export const PROOF_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']
export const PROOF_ACCEPT = PROOF_TYPES.join(',')

const MESSAGES = {
  no_kind: 'Escolha o motivo.',
  reason_missing: 'Escreva o motivo.',
  reason_too_long: `O motivo pode ter até ${MAX_REASON} caracteres.`,
  no_proof: 'Anexe pelo menos uma imagem de prova.',
  too_many_proofs: `São até ${MAX_PROOFS} imagens de prova.`,
  not_image: 'A prova precisa ser uma imagem PNG, JPG, GIF ou WebP.',
  too_large: 'Cada imagem pode ter até 5 MB.',
  no_space: 'O servidor está sem espaço para guardar as provas agora.',
  record_not_saved: 'A pessoa saiu do servidor, mas o registro de má conduta não foi gravado.'
} as const

export function emptyDraft(): ConductDraft {
  return { kind: null, reason: '', proofs: [] }
}

export type DraftCheck = { ok: true } | { ok: false; error: string }

/** Confere o formulário antes de enviar (o servidor confere de novo). */
export function validateDraft(draft: ConductDraft): DraftCheck {
  if (draft.kind === null) return { ok: false, error: MESSAGES.no_kind }
  if (draft.kind === 'other') return { ok: true }
  const reason = draft.reason.trim()
  if (!reason) return { ok: false, error: MESSAGES.reason_missing }
  if ([...reason].length > MAX_REASON) return { ok: false, error: MESSAGES.reason_too_long }
  if (draft.proofs.length === 0) return { ok: false, error: MESSAGES.no_proof }
  return { ok: true }
}

/** Por que a imagem não serve (undefined = serve). */
function proofProblem(file: File): string | undefined {
  if (!PROOF_TYPES.includes(file.type)) return MESSAGES.not_image
  if (file.size > MAX_PROOF_BYTES) return MESSAGES.too_large
  return undefined
}

/** Junta as imagens escolhidas às que já estão, até 4; a primeira recusa vira o erro. */
export function addProofs(current: File[], picked: File[]): { proofs: File[]; error?: string } {
  const proofs = [...current]
  let error: string | undefined
  for (const file of picked) {
    const problem = proofs.length >= MAX_PROOFS ? MESSAGES.too_many_proofs : proofProblem(file)
    if (problem) error ??= problem
    else proofs.push(file)
  }
  return error ? { proofs, error } : { proofs }
}

/** Mensagem do erro de registrar: os códigos do registro e, depois, os da moderação. */
export function conductErrorMessage(err: unknown, fallback: string): string {
  const code = err && typeof err === 'object' && 'code' in err ? (err as { code?: unknown }).code : undefined
  if (typeof code === 'string' && code in MESSAGES) return MESSAGES[code as keyof typeof MESSAGES]
  return err ? actionErrorMessage(err, fallback) : fallback
}
