//! O registro do SDK e do WebRTC no stderr, para investigar uma live com problema:
//! `SALINHA_LIVE_LOG=debug` (ou `info`, `warn`). Sem a variável, só os nossos avisos.

use log::{LevelFilter, Log, Metadata, Record};

struct Stderr;

impl Log for Stderr {
    fn enabled(&self, _: &Metadata) -> bool {
        true
    }

    fn log(&self, record: &Record) {
        eprintln!("[{} {}] {}", record.level(), record.target(), record.args().to_string().trim_end());
    }

    fn flush(&self) {}
}

pub fn start() {
    let level = std::env::var("SALINHA_LIVE_LOG").ok().and_then(|level| level.parse::<LevelFilter>().ok());
    if let Some(level) = level {
        if log::set_logger(&Stderr).is_ok() {
            log::set_max_level(level);
        }
    }
}
