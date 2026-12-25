//! A sala do LiveKit: entrar como o participante "tela", sair e por que ela acabou.

use std::sync::Arc;
use std::time::Duration;

use livekit::prelude::*;
use livekit::DisconnectReason;
use tokio::sync::mpsc::UnboundedReceiver;
use tokio::sync::watch;

/// Sala fora do ar não segura o fim da live (o app mata o helper 3 s depois do `stop`).
const LEAVE: Duration = Duration::from_secs(2);
/// Ida e volta até o servidor: fechar com uma resposta dele a caminho derruba a conexão
/// de vez no Windows, e a despedida pode se perder junto.
const ANSWERS: Duration = Duration::from_millis(300);

/// A sala, assim que entramos nela.
pub type Entered = Option<Arc<Room>>;

/// Numa tarefa à parte: parar a live no meio não interrompe a entrada, e quem entrou precisa
/// se despedir (`wait_and_leave`). Sem isso o participante ficava uns 20 s na sala.
pub async fn connect(
    url: &str,
    token: &str,
    entered: watch::Sender<Entered>,
) -> Result<(Arc<Room>, UnboundedReceiver<RoomEvent>), String> {
    let (url, token) = (url.to_owned(), token.to_owned());
    let mut options = RoomOptions::default();
    // Não assina ninguém (o token nem deixa); o SFU pausa camadas sem espectador.
    options.auto_subscribe = false;
    options.dynacast = true;
    let entering = tokio::spawn(async move {
        let (room, events) = Room::connect(&url, &token, options).await.map_err(|e| e.to_string())?;
        let room = Arc::new(room);
        entered.send_replace(Some(room.clone()));
        Ok((room, events))
    });
    entering.await.map_err(|e| e.to_string())?
}

pub async fn say_goodbye(room: &Room) {
    let _ = tokio::time::timeout(LEAVE, room.close()).await;
}

/// Pararam a live enquanto ela subia: sai da sala, terminando de entrar se for o caso.
pub async fn wait_and_leave(mut entered: watch::Receiver<Entered>) {
    let bye = async {
        let room = entered.wait_for(Option::is_some).await.ok().and_then(|room| room.clone());
        if let Some(room) = room {
            tokio::time::sleep(ANSWERS).await;
            let _ = room.close().await;
        }
    };
    let _ = tokio::time::timeout(LEAVE, bye).await;
}

/// O motivo do fim, se foi a sala que acabou.
pub fn on_room(event: Option<RoomEvent>) -> Option<&'static str> {
    match event {
        // Quem modera tirou a live da sala: o app não deve voltar sozinho.
        Some(RoomEvent::Disconnected { reason: DisconnectReason::ParticipantRemoved }) => Some("removed"),
        Some(RoomEvent::Disconnected { .. }) | None => Some("disconnected"),
        Some(_) => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn remocao_pela_moderacao_tem_motivo_proprio() {
        let removed = RoomEvent::Disconnected { reason: DisconnectReason::ParticipantRemoved };
        assert_eq!(on_room(Some(removed)), Some("removed"));
        let lost = RoomEvent::Disconnected { reason: DisconnectReason::UnknownReason };
        assert_eq!(on_room(Some(lost)), Some("disconnected"));
    }

    #[tokio::test]
    async fn parar_antes_de_entrar_ou_com_a_entrada_recusada_nao_espera() {
        let (entering, entered) = watch::channel(None);
        drop(entering);
        let left = tokio::time::timeout(Duration::from_millis(200), wait_and_leave(entered)).await;
        assert!(left.is_ok());
    }
}
