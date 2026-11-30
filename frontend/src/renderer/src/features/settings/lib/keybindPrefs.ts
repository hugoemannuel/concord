import { isValidBinding, type Binding } from './keybinds'
import { SHORTCUT_BY_ID, defaultBindings, type BindingMap, type ShortcutId } from './shortcuts'

/** Só o que o usuário mudou: null = sem atalho; ausente = o de fábrica. */
export type BindingOverrides = Partial<Record<ShortcutId, Binding | null>>
export type GlobalFlags = Partial<Record<ShortcutId, boolean>>

export interface KeybindPrefs {
  overrides: BindingOverrides
  /** Ações de voz que valem com o app em segundo plano. */
  global: GlobalFlags
}

/** O atalho global no main: valendo, em uso por outro programa, ou a tecla/o sistema não deixa. */
export type GlobalStatus = 'ok' | 'taken' | 'unsupported'
export type GlobalStatusMap = Partial<Record<ShortcutId, GlobalStatus>>

const GLOBAL_STATUSES = new Set<unknown>(['ok', 'taken', 'unsupported'])

/** Resposta do main → status por ação (ação desconhecida ou valor estranho some). */
export function sanitizeGlobalStatus(raw: unknown): GlobalStatusMap {
  const out: GlobalStatusMap = {}
  if (typeof raw !== 'object' || raw === null) return out
  for (const [id, status] of Object.entries(raw)) {
    if (Object.hasOwn(SHORTCUT_BY_ID, id) && GLOBAL_STATUSES.has(status)) {
      out[id as ShortcutId] = status as GlobalStatus
    }
  }
  return out
}

const GLOBAL_WARNINGS: Record<GlobalStatus, string | null> = {
  ok: null,
  taken: 'Não foi possível ativar fora do app: o atalho está em uso por outro programa.',
  unsupported: 'Não foi possível ativar fora do app com esse atalho neste computador.'
}

/** Aviso embaixo do "Funcionar com o app em segundo plano", ou null. */
export function globalStatusWarning(status: GlobalStatus | undefined): string | null {
  return status ? GLOBAL_WARNINGS[status] : null
}

export const EMPTY_PREFS: KeybindPrefs = { overrides: {}, global: {} }

/** Atalhos em vigor: os de fábrica com as mudanças do usuário por cima. */
export function effectiveBindings(overrides: BindingOverrides): BindingMap {
  return { ...defaultBindings(), ...overrides }
}

/** JSON salvo → preferências válidas (ação desconhecida ou atalho inválido some). */
export function sanitizeKeybindPrefs(raw: unknown): KeybindPrefs {
  if (typeof raw !== 'object' || raw === null) return EMPTY_PREFS
  const { overrides: rawOverrides, global: rawGlobal } = raw as Record<string, unknown>
  const overrides: BindingOverrides = {}
  const global: GlobalFlags = {}
  if (typeof rawOverrides === 'object' && rawOverrides !== null) {
    for (const [id, value] of Object.entries(rawOverrides)) {
      if (!(id in SHORTCUT_BY_ID)) continue
      if (value === null || isValidBinding(value)) overrides[id as ShortcutId] = value
    }
  }
  if (typeof rawGlobal === 'object' && rawGlobal !== null) {
    for (const [id, value] of Object.entries(rawGlobal)) {
      if (id in SHORTCUT_BY_ID && SHORTCUT_BY_ID[id as ShortcutId].canBeGlobal && value === true) {
        global[id as ShortcutId] = true
      }
    }
  }
  return { overrides, global }
}

/** Atalhos de voz com "fora do app" ligado e um atalho definido, para o main registrar. */
export function globalBindingList(
  bindings: BindingMap,
  global: GlobalFlags
): { id: ShortcutId; binding: Binding }[] {
  const list: { id: ShortcutId; binding: Binding }[] = []
  for (const id of Object.keys(global) as ShortcutId[]) {
    const binding = bindings[id]
    if (global[id] && SHORTCUT_BY_ID[id]?.canBeGlobal && binding) list.push({ id, binding })
  }
  return list
}
