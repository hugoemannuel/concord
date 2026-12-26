// Salinha: encoder de vídeo de fora ligado ao WebRTC por uma interface C
// (docs/adr/0135). O concord-live registra a tabela antes de criar a primeira
// conexão; daí em diante o WebRTC manda (banda, quadro-chave, camadas) e os
// quadros são texturas da placa, referidas por um número (slot).
#pragma once

#include <cstddef>
#include <cstdint>

extern "C" {

enum SalinhaCodec : int32_t {
  kSalinhaH264 = 0,
  kSalinhaH265 = 1,
  kSalinhaAv1 = 2,
};

struct SalinhaEncoderConfig {
  int32_t codec;
  uint32_t width;
  uint32_t height;
  double fps;
  uint64_t target_bps;
};

struct SalinhaEncodedFrame {
  // O mesmo `id` recebido em `encode`.
  uint64_t id;
  const uint8_t* data;
  size_t size;
  int32_t key;
  // QP médio do quadro; -1 = o encoder não diz.
  int32_t qp;
};

// O pedaço do quadro que interessa, em pixels da textura.
struct SalinhaCrop {
  int32_t x;
  int32_t y;
  int32_t width;
  int32_t height;
};

// `data` nulo = o encoder descartou o quadro. Pode vir de qualquer thread, na
// ordem dos `encode`. Nunca depois de `close` voltar.
typedef void (*SalinhaOnEncoded)(void* sink, const SalinhaEncodedFrame* frame);

struct SalinhaEncoderApi {
  // Bits (1 << SalinhaCodec) que a placa codifica. Lido para negociar e de novo ao
  // criar cada encoder: um codec pode perder o lugar nela.
  uint32_t (*codecs)();
  // Nulo = não abriu. No H.264, o do processador assume.
  void* (*open)(const SalinhaEncoderConfig* config,
                void* sink,
                SalinhaOnEncoded on_encoded);
  // 0 = aceito; 1 = fila cheia (o quadro é descartado); -1 = o encoder morreu e a live
  // acaba; -2 = morreu, e o do processador assume (só H.264).
  int32_t (*encode)(void* encoder,
                    int32_t slot,
                    const SalinhaCrop* crop,
                    uint64_t id,
                    int32_t key);
  void (*rates)(void* encoder, uint64_t target_bps, double fps);
  // Nome do encoder em uso, para as estatísticas (estático).
  const char* (*name)(void* encoder);
  void (*close)(void* encoder);
  // O WebRTC soltou o quadro.
  void (*release_slot)(int32_t slot);
  // Copia o quadro para I420 (só quando o encoder é o do processador). 0 = ok.
  int32_t (*read_i420)(int32_t slot,
                       uint8_t* y, int32_t stride_y,
                       uint8_t* u, int32_t stride_u,
                       uint8_t* v, int32_t stride_v,
                       int32_t width, int32_t height);
};

// `api` precisa viver até o fim do processo.
void salinha_set_encoder_api(const SalinhaEncoderApi* api);

}  // extern "C"

#ifdef __cplusplus
#include <memory>

#include "api/scoped_refptr.h"
#include "api/video/video_frame_buffer.h"
#include "api/video_codecs/video_encoder_factory.h"

namespace livekit_ffi {

// Nulo enquanto ninguém registrou a interface.
std::unique_ptr<webrtc::VideoEncoderFactory> CreateExternalVideoEncoderFactory();

// Passa a ser dono do slot: solta quando o último quadro acabar.
webrtc::scoped_refptr<webrtc::VideoFrameBuffer> CreateExternalFrameBuffer(
    int32_t slot,
    int width,
    int height);

}  // namespace livekit_ffi
#endif
