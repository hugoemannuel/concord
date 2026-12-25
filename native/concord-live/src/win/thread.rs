//! Prioridade das threads da live, e a tela acesa enquanto ela dura.

use windows::Win32::System::Power::{SetThreadExecutionState, ES_CONTINUOUS, ES_DISPLAY_REQUIRED, ES_SYSTEM_REQUIRED};
use windows::Win32::System::Threading::{GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_HIGHEST};

/// Captura e saída do encoder quase não usam processador, mas têm hora marcada:
/// com um jogo ocupando todos os núcleos, precisam passar na frente.
pub fn raise_priority() {
    unsafe {
        let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_HIGHEST);
    }
}

/// Quem transmite pode ficar sem tocar no mouse. Com o monitor apagado não há imagem nova
/// para capturar, então a tela fica acesa até a thread que chamou acabar.
pub fn keep_display_on() {
    unsafe { SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED) };
}
