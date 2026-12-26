#pragma once

#include <cstdint>
#include <memory>

#include "p2p/base/basic_packet_socket_factory.h"

namespace livekit_ffi {

// Salinha: a live só se conecta ao servidor, ninguém se conecta a ela. O WebRTC abria
// mesmo assim uma porta TCP de escuta por placa de rede, e na primeira live o Firewall do
// Windows perguntava se o programa podia receber conexões. Sem a escuta, o WebRTC segue
// com o UDP e com o TCP de saída (docs/adr/0135).
class OutboundSocketFactory final : public webrtc::BasicPacketSocketFactory {
 public:
  using webrtc::BasicPacketSocketFactory::BasicPacketSocketFactory;

  std::unique_ptr<webrtc::AsyncListenSocket> CreateServerTcpSocket(
      const webrtc::Environment&,
      const webrtc::SocketAddress&,
      uint16_t,
      uint16_t,
      int) override {
    return nullptr;
  }
};

}  // namespace livekit_ffi
