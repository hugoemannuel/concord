import { useRef } from 'react'
import type { TextInputInstance } from 'react-native'

export interface FieldRefs {
  /** Para o `ref` do campo de nome `name`. */
  register: (name: string) => (input: TextInputInstance | null) => void
  /** Leva o cursor ao campo; false se ele não é de digitar (sim ou não). */
  focus: (name: string) => boolean
}

/** Os campos de um formulário pelo nome, para o "Próximo" do teclado e para levar ao que tem erro. */
export function useFieldRefs(): FieldRefs {
  const inputs = useRef(new Map<string, TextInputInstance>())
  const refs = useRef<FieldRefs>({
    register: (name) => (input) => {
      if (input) inputs.current.set(name, input)
      else inputs.current.delete(name)
    },
    focus: (name) => {
      const input = inputs.current.get(name)
      input?.focus()
      return input !== undefined
    }
  })
  return refs.current
}
