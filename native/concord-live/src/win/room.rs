//! A sala do LiveKit: entrar como o participante "tela", sair e por que ela acabou.

use std::sync::Arc;
use std::time::{Duration, Instant};

use livekit::prelude::*;
use livekit::DisconnectReason;
use tokio::sync::mpsc::UnboundedReceiver;
use tokio::sync::watch;

/// Sala fora do ar não segura o fim da live (o app mata o helper 3 s depois do `stop`).
const LEAVE: Duration = Duration::from_secs(2);
/// Ida e volta até o servidor: fechar com uma resposta dele a caminho derruba a conexão
/// de vez no Windows, e a despedida pode se perder junto.
const ANSWERS: Duration = Duration::from_millis(300);

/// Quanto uma faixa pode faltar na sala. Ao reconectar, o SDK publica todas de novo e
/// desiste de cada uma em 10 s.
const MISSING: Duration = Duration::from_secs(15);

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

/// As faixas publicadas seguem na sala? Se a rede cai de novo enquanto o SDK as republica,
/// ele desiste delas e continua conectado: a live seguia no ar sem imagem nem som.
pub struct OnAir {
    tracks: usize,
    missing: Option<Instant>,
}

impl OnAir {
    pub fn new(tracks: usize) -> Self {
        Self { tracks, missing: None }
    }

    /// `published`: quantas estão na sala agora. Perdidas de vez?
    pub fn lost(&mut self, published: usize, now: Instant) -> bool {
        if published >= self.tracks {
            self.missing = None;
            return false;
        }
        now - *self.missing.get_or_insert(now) >= MISSING
    }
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

    /// Regressão: a escuta em TCP fazia o Firewall do Windows perguntar na primeira live. Quem
    /// escuta anuncia `tcptype passive`; quem só sai, `active` (outbound_socket_factory.h).
    #[tokio::test(flavor = "multi_thread")]
    async fn so_conexoes_de_saida() {
        use libwebrtc::data_channel::DataChannelInit;
        use libwebrtc::peer_connection::OfferOptions;
        use libwebrtc::peer_connection_factory::{PeerConnectionFactory, RtcConfiguration};

        let pc = PeerConnectionFactory::default()
            .create_peer_connection(RtcConfiguration::default())
            .unwrap();
        let (found, mut candidates) = tokio::sync::mpsc::unbounded_channel();
        pc.on_ice_candidate(Some(Box::new(move |c| _ = found.send(c.to_string()))));
        let _channel = pc.create_data_channel("teste", DataChannelInit::default()).unwrap();
        let offer = pc.create_offer(OfferOptions::default()).await.unwrap();
        pc.set_local_description(offer).await.unwrap();
        let mut all = Vec::new();
        // Vêm em seguida, com o TCP por último: um segundo sem nenhum e acabou.
        while let Ok(Some(c)) = tokio::time::timeout(Duration::from_secs(1), candidates.recv()).await {
            all.push(c);
        }
        pc.close();
        assert!(all.iter().any(|c| c.contains(" udp ")), "{all:?}");
        assert!(all.iter().any(|c| c.contains("tcptype active")), "{all:?}");
        assert!(!all.iter().any(|c| c.contains("tcptype passive")), "{all:?}");
    }

    /// Regressão: duas quedas de rede seguidas deixavam a live no ar sem nada.
    #[test]
    fn faixa_que_nao_volta_encerra_e_a_que_demora_nao() {
        let start = Instant::now();
        let at = |seconds| start + Duration::from_secs(seconds);
        let mut on_air = OnAir::new(2);
        assert!(!on_air.lost(2, at(0)));
        assert!(!on_air.lost(0, at(100)) && !on_air.lost(1, at(112)), "o SDK ainda pode publicar");
        assert!(!on_air.lost(2, at(114)));
        assert!(!on_air.lost(1, at(120)), "a conta recomeça");
        assert!(on_air.lost(1, at(135)), "só o som também conta");
    }

    #[tokio::test]
    async fn parar_antes_de_entrar_ou_com_a_entrada_recusada_nao_espera() {
        let (entering, entered) = watch::channel(None);
        drop(entering);
        let left = tokio::time::timeout(Duration::from_millis(200), wait_and_leave(entered)).await;
        assert!(left.is_ok());
    }
}
