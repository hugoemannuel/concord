// Cópia do desktop (frontend/src/renderer/src/features/botMessages/lib/modalForm.ts): mantenha os dois iguais.
import type { ModalField } from './types'

const MAX_LENGTH = 4000

export const modalMaxLength = (field: ModalField): number =>
  Math.min(field.max_length || MAX_LENGTH, MAX_LENGTH)

/** Campos obrigatórios em branco. */
export function modalErrors(fields: ModalField[], values: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    fields.filter((f) => f.required && !values[f.id]?.trim()).map((f) => [f.id, 'Preencha este campo.'])
  )
}
