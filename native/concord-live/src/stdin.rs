//! Os comandos do Electron, um por linha.

use std::io::BufRead;

use tokio::sync::mpsc::{unbounded_channel, UnboundedReceiver};

use crate::protocol::{parse_command, Command, ErrorCode, Event};

/// Lê o stdin numa thread própria; EOF (a Salinha morreu ou recarregou) vira `stop`.
pub fn commands(emit: fn(Event)) -> UnboundedReceiver<Command> {
    let (tx, rx) = unbounded_channel();
    std::thread::spawn(move || {
        for line in std::io::stdin().lock().lines() {
            let Ok(line) = line else { break };
            if line.trim().is_empty() {
                continue;
            }
            match parse_command(&line) {
                Ok(command) => {
                    if tx.send(command).is_err() {
                        return;
                    }
                }
                Err(message) => emit(Event::Error { code: ErrorCode::BadCommand, message }),
            }
        }
        let _ = tx.send(Command::Stop);
    });
    rx
}
