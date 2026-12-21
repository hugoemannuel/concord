// Cópia do desktop (frontend/.../features/personalNotes/lib/draftQueue.ts): mantenha igual.

// A gravação automática dos campos que se salvam sozinhos (apelido e nota).
// Vive fora do componente: fechar o cartão no meio não perde nem embaralha
// nada. Cada campo tem a sua chave; as gravações dele saem uma de cada vez, na
// ordem em que foram feitas.

export type SubmitResult =
  /** Igual ao que já está salvo. */
  | 'unchanged'
  /** Igual ao que já está a caminho. */
  | 'sending'
  | 'saved'
  | 'failed'
  /** A conta mudou desde que o campo abriu: o texto era da outra. */
  | 'discarded'

interface Draft {
  text: string
}
interface Field {
  /** Termina quando a última gravação pedida terminar. */
  tail: Promise<unknown>
  /** O último texto pedido e ainda não confirmado. */
  latest: Draft | null
}

let session = 0
const fields = new Map<string, Field>()
/** O que não deu para salvar: o campo reabre com ele. */
const unsaved = new Map<string, string>()

/** Marca a conta de agora: passe a submitDraft o que valia quando o campo abriu. */
export const draftSession = (): number => session

export const unsavedDraft = (key: string): string | null => unsaved.get(key) ?? null

/** Trocou de conta: nada do que a outra digitou fica nem é gravado. */
export function forgetDrafts(): void {
  session++
  fields.clear()
  unsaved.clear()
}

/** O campo já pode mostrar o que está salvo (nos outros casos o texto continua nele). */
export const isSettled = (result: SubmitResult): boolean =>
  result === 'saved' || result === 'unchanged'

const same = (a: string, b: string): boolean => a.trim() === b.trim()

export interface DraftSubmit {
  key: string
  /** draftSession() de quando o campo abriu. */
  session: number
  /** null = nada foi digitado. */
  draft: string | null
  saved: string
  save: (text: string) => Promise<void>
  onError: (err: unknown) => void
}

/** Pede a gravação do texto; compara com o que está a caminho, não só com o já salvo. */
export async function submitDraft({ draft, ...rest }: DraftSubmit): Promise<SubmitResult> {
  if (draft === null) return 'unchanged'
  const o = { ...rest, draft }
  if (o.session !== session) return 'discarded'
  const field = fields.get(o.key) ?? { tail: Promise.resolve(), latest: null }
  if (field.latest) {
    if (same(o.draft, field.latest.text)) return 'sending'
  } else if (same(o.draft, o.saved)) {
    unsaved.delete(o.key)
    return 'unchanged'
  }
  fields.set(o.key, field)
  return send(o, field)
}

async function send(o: DraftSubmit & { draft: string }, field: Field): Promise<SubmitResult> {
  const draft: Draft = { text: o.draft }
  field.latest = draft
  const run = field.tail.then(() => (o.session === session ? o.save(o.draft) : undefined))
  field.tail = run.catch(() => undefined)
  let failure: { err: unknown } | null = null
  try {
    await run
  } catch (err) {
    failure = { err }
  }
  if (o.session !== session) return 'discarded'
  const last = field.latest === draft
  if (last) field.latest = null
  if (!failure) {
    if (last) unsaved.delete(o.key)
    return 'saved'
  }
  if (last) unsaved.set(o.key, o.draft)
  o.onError(failure.err)
  return 'failed'
}
