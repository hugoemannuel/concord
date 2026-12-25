//! Prioridade das threads da live.

use windows::Win32::System::Threading::{GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_HIGHEST};

/// Captura e saída do encoder quase não usam processador, mas têm hora marcada:
/// com um jogo ocupando todos os núcleos, precisam passar na frente.
pub fn raise_priority() {
    unsafe {
        let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_HIGHEST);
    }
}
