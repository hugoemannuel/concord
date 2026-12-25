//! concord-live: a live da Salinha pelo SDK Rust do LiveKit (docs/adr/0031, 0135).
//!
//! O Electron abre este processo, manda `start` pelo stdin e lê os eventos no
//! stdout (um JSON por linha, ver protocol.rs). stdin fechado = a Salinha
//! morreu ou recarregou: a live para e o processo sai.

/// `eprintln!` que não derruba o processo: com a Salinha morta, o stderr está fechado.
#[cfg(windows)]
macro_rules! note {
    ($($text:tt)*) => {{
        use std::io::Write;
        let _ = writeln!(std::io::stderr(), $($text)*);
    }};
}

mod protocol;
mod size;

#[cfg(any(target_os = "linux", windows))]
mod layers;
#[cfg(any(target_os = "linux", windows))]
mod stats;
#[cfg(any(target_os = "linux", windows))]
mod stdin;

#[cfg(target_os = "linux")]
mod capture;
#[cfg(target_os = "linux")]
mod session;

#[cfg(windows)]
mod win;

use protocol::{event_line, Event};

fn emit(event: Event) {
    use std::io::Write;
    let mut out = std::io::stdout().lock();
    let _ = writeln!(out, "{}", event_line(&event));
    let _ = out.flush();
}

#[cfg(target_os = "linux")]
fn main() {
    linux::main();
}

#[cfg(windows)]
fn main() {
    win::main();
}

#[cfg(not(any(target_os = "linux", windows)))]
fn main() {
    emit(Event::Ended { reason: "unsupported_platform".into() });
    std::process::exit(2);
}

#[cfg(target_os = "linux")]
mod linux {
    use std::sync::Arc;

    use crate::protocol::{Command, Event};
    use crate::session::{self, Start};
    use crate::stdin;

    fn start_of(command: Command) -> Option<Start> {
        match command {
            Command::Start { url, token, quality, encoder, simulcast, .. } => {
                Some(Start { url, token, quality, encoder, simulcast })
            }
            _ => None,
        }
    }

    pub fn main() {
        let mut rx = stdin::commands(super::emit);
        let runtime = tokio::runtime::Builder::new_multi_thread().enable_all().build().expect("tokio");
        let reason = runtime.block_on(async move {
            loop {
                match rx.recv().await {
                    Some(Command::Stop) | None => return "stopped".to_string(),
                    Some(command) => {
                        if let Some(start) = start_of(command) {
                            return session::run(start, rx, Arc::new(super::emit)).await;
                        }
                    }
                }
            }
        });
        super::emit(Event::Ended { reason });
        // Threads do libwebrtc/glib não seguram o processo.
        std::process::exit(0);
    }
}
