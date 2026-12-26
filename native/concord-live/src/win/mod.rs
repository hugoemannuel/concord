//! A live no Windows: captura (Windows.Graphics.Capture), conversão e encoder
//! (NVENC ou Media Foundation) na placa, e envio pelo SDK do LiveKit. Ver o ADR 0135.

mod audio;
mod capture;
mod controls;
mod convert;
mod encoder;
mod frame;
mod freeze;
mod gpu;
mod logs;
mod meter;
mod pace;
mod pipeline;
mod plan;
mod preview;
mod readback;
mod resize;
mod room;
mod session;
mod software;
mod start;
mod target;
mod thread;

use std::sync::Arc;

use crate::protocol::{Command, ErrorCode, Event};
use crate::{emit, stdin};

/// `concord-live capacidades`: o que este computador captura e codifica.
fn capabilities() {
    let supported = capture::supported();
    let mut encoders = if supported { encoder::capabilities() } else { Vec::new() };
    if supported && encoders.is_empty() {
        encoders.push(software::info(software::cores()));
    }
    emit(Event::Capabilities { supported, encoders });
}

fn per_monitor_pixels() {
    use windows::Win32::UI::HiDpi::{SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2};
    // Os retângulos dos monitores em pixels de verdade, com qualquer zoom do Windows.
    let _ = unsafe { SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2) };
}

pub fn main() {
    logs::start();
    per_monitor_pixels();
    let _ = wasapi::initialize_mta();
    if std::env::args().nth(1).as_deref() == Some("capacidades") {
        capabilities();
        // Os drivers de vídeo deixam threads: não espera por elas.
        std::process::exit(0);
    }
    let mut commands = stdin::commands(emit);
    let runtime = tokio::runtime::Builder::new_multi_thread().enable_all().build().expect("tokio");
    let reason = runtime.block_on(async move {
        loop {
            match commands.recv().await {
                Some(Command::Stop) | None => return "stopped",
                Some(command @ Command::Start { .. }) => match start::Start::from_command(command) {
                    Ok(start) => return session::run(start, commands, Arc::new(emit)).await,
                    Err(message) => emit(Event::Error { code: ErrorCode::BadCommand, message }),
                },
                Some(_) => {}
            }
        }
    });
    emit(Event::Ended { reason: reason.into() });
    std::process::exit(0);
}
