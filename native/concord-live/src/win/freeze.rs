//! O driver de vídeo pode travar dentro de uma chamada e nunca devolvê-la (a NVIDIA
//! tem esse defeito com a memória da placa quase cheia). Nenhum erro chega, e encerrar a
//! live também esperaria por ele: quem assiste ficaria no último quadro para sempre. Este
//! vigia avisa e, se o fim não vier, acaba com o processo: o Chromium assume a live.

use std::sync::{Mutex, MutexGuard, Once};
use std::time::Duration;

use windows::Win32::System::Threading::{GetCurrentProcess, TerminateProcess};

use super::session::Emit;
use crate::protocol::Event;

const LOOK_EVERY: Duration = Duration::from_millis(500);
/// Vista em tantas voltas (5 s), a chamada não volta mais. Em voltas, não em horas: com o
/// computador suspenso no meio dela, o relógio pularia.
const FROZEN: u32 = 10;
/// Do aviso ao fim em ordem da live.
const GRACE: Duration = Duration::from_secs(3);

/// As chamadas ao driver em curso: o número de cada uma e em quantas voltas já foi vista.
struct Calls {
    running: Vec<(u64, u32)>,
    next: u64,
}

impl Calls {
    const fn new() -> Self {
        Self { running: Vec::new(), next: 0 }
    }

    fn enter(&mut self) -> u64 {
        self.next += 1;
        self.running.push((self.next, 0));
        self.next
    }

    fn leave(&mut self, id: u64) {
        self.running.retain(|&(running, _)| running != id);
    }

    /// Uma volta do vigia; `true` = alguma chamada não volta mais.
    fn look(&mut self) -> bool {
        self.running.iter_mut().for_each(|(_, looks)| *looks += 1);
        self.running.iter().any(|&(_, looks)| looks >= FROZEN)
    }
}

static CALLS: Mutex<Calls> = Mutex::new(Calls::new());

fn calls() -> MutexGuard<'static, Calls> {
    CALLS.lock().unwrap_or_else(|e| e.into_inner())
}

#[cfg(test)]
pub fn look() -> bool {
    calls().look()
}

/// Uma chamada em curso, até sair de escopo.
pub struct Call(u64);

impl Drop for Call {
    fn drop(&mut self) {
        calls().leave(self.0);
    }
}

pub fn call() -> Call {
    Call(calls().enter())
}

/// Vigia as chamadas até a primeira que travar.
pub fn watch(broken: impl Fn(String) + Send + 'static) {
    std::thread::spawn(move || loop {
        std::thread::sleep(LOOK_EVERY);
        if calls().look() {
            return broken("o driver de vídeo travou".into());
        }
    });
}

/// A live vai acabar por `reason`. Se nem isso ela conseguir, acaba à força.
pub fn end_anyway(emit: Emit, reason: &'static str) {
    static ONCE: Once = Once::new();
    ONCE.call_once(|| {
        std::thread::spawn(move || {
            std::thread::sleep(GRACE);
            note!("a live não encerrou sozinha");
            emit(Event::Ended { reason: reason.into() });
            // O `exit` esperaria o driver.
            unsafe {
                let _ = TerminateProcess(GetCurrentProcess(), 0);
            }
        });
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn so_a_chamada_que_nao_volta_e_dada_como_travada() {
        let mut calls = Calls::new();
        let stuck = calls.enter();
        // As outras vão e voltam enquanto isso.
        let frozen_at = (1..=FROZEN).find(|_| {
            let other = calls.enter();
            let frozen = calls.look();
            calls.leave(other);
            frozen
        });
        assert_eq!(frozen_at, Some(FROZEN));
        calls.leave(stuck);
        assert!(!calls.look(), "voltou");
    }
}
