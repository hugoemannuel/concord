// Salinha: ver livekit/external_video_encoder.h.
#include "livekit/external_video_encoder.h"

#include <algorithm>
#include <atomic>
#include <deque>
#include <optional>
#include <utility>
#include <vector>

#include "absl/container/inlined_vector.h"
#include "api/make_ref_counted.h"
#include "api/video/encoded_image.h"
#include "api/video/i420_buffer.h"
#include "api/video/video_codec_constants.h"
#include "api/video/video_frame.h"
#include "api/video_codecs/scalability_mode.h"
#include "api/video_codecs/video_encoder.h"
#include "api/video_codecs/video_encoder_software_fallback_wrapper.h"
#include "av1_bitstream.h"
#include "modules/video_coding/include/video_codec_interface.h"
#include "modules/video_coding/include/video_error_codes.h"
#include "modules/video_coding/svc/scalable_video_controller_no_layering.h"
#include "rtc_base/logging.h"
#include "rtc_base/synchronization/mutex.h"

#if defined(WEBRTC_USE_H264)
#include "api/video_codecs/video_encoder_factory_template_open_h264_adapter.h"
#endif

namespace {

std::atomic<const SalinhaEncoderApi*> g_api{nullptr};

const SalinhaEncoderApi* Api() {
  return g_api.load(std::memory_order_acquire);
}

}  // namespace

extern "C" void salinha_set_encoder_api(const SalinhaEncoderApi* api) {
  g_api.store(api, std::memory_order_release);
}

namespace livekit_ffi {
namespace {

using webrtc::CodecSpecificInfo;
using webrtc::EncodedImage;
using webrtc::EncodedImageBuffer;
using webrtc::EncodedImageCallback;
using webrtc::SdpVideoFormat;
using webrtc::VideoCodecType;
using webrtc::VideoEncoder;
using webrtc::VideoFrame;
using webrtc::VideoFrameBuffer;
using webrtc::VideoFrameType;

// A textura de um quadro. As cópias cortadas ou reduzidas (CropAndScale) apontam
// para o mesmo slot: o encoder corta e reduz na placa para o tamanho dele.
class Slot : public webrtc::RefCountInterface {
 public:
  explicit Slot(int32_t id) : id_(id) {}
  int32_t id() const { return id_; }

 protected:
  ~Slot() override {
    if (const SalinhaEncoderApi* api = Api())
      api->release_slot(id_);
  }

 private:
  const int32_t id_;
};

class ExternalFrameBuffer : public VideoFrameBuffer {
 public:
  ExternalFrameBuffer(webrtc::scoped_refptr<Slot> slot,
                      SalinhaCrop crop,
                      int width,
                      int height)
      : slot_(std::move(slot)), crop_(crop), width_(width), height_(height) {}

  Type type() const override { return Type::kNative; }
  int width() const override { return width_; }
  int height() const override { return height_; }
  int32_t slot() const { return slot_->id(); }
  const SalinhaCrop& crop() const { return crop_; }

  webrtc::scoped_refptr<webrtc::I420BufferInterface> ToI420() override {
    auto buffer = webrtc::I420Buffer::Create(width_, height_);
    const SalinhaEncoderApi* api = Api();
    if (!api || api->read_i420(slot_->id(), buffer->MutableDataY(),
                               buffer->StrideY(), buffer->MutableDataU(),
                               buffer->StrideU(), buffer->MutableDataV(),
                               buffer->StrideV(), width_, height_) != 0) {
      webrtc::I420Buffer::SetBlack(buffer.get());
    }
    return buffer;
  }

  // O pedido vem nos pixels desta cópia, que já pode ser um pedaço reduzido.
  webrtc::scoped_refptr<VideoFrameBuffer> CropAndScale(
      int offset_x,
      int offset_y,
      int crop_width,
      int crop_height,
      int scaled_width,
      int scaled_height) override {
    const SalinhaCrop crop{
        .x = crop_.x + offset_x * crop_.width / width_,
        .y = crop_.y + offset_y * crop_.height / height_,
        .width = crop_width * crop_.width / width_,
        .height = crop_height * crop_.height / height_,
    };
    return webrtc::make_ref_counted<ExternalFrameBuffer>(
        slot_, crop, scaled_width, scaled_height);
  }

 private:
  const webrtc::scoped_refptr<Slot> slot_;
  const SalinhaCrop crop_;
  const int width_;
  const int height_;
};

std::optional<SalinhaCodec> CodecOf(const SdpVideoFormat& format) {
  if (format.name == "H264")
    return kSalinhaH264;
  if (format.name == "H265" || format.name == "HEVC")
    return kSalinhaH265;
  if (format.name == "AV1")
    return kSalinhaAv1;
  return std::nullopt;
}

VideoCodecType TypeOf(SalinhaCodec codec) {
  switch (codec) {
    case kSalinhaH264:
      return webrtc::kVideoCodecH264;
    case kSalinhaH265:
      return webrtc::kVideoCodecH265;
    case kSalinhaAv1:
      return webrtc::kVideoCodecAV1;
  }
}

class ExternalVideoEncoder final : public VideoEncoder {
 public:
  ExternalVideoEncoder(const SalinhaEncoderApi* api, SalinhaCodec codec)
      : api_(api), codec_(codec) {}

  ~ExternalVideoEncoder() override { Release(); }

  int32_t InitEncode(const webrtc::VideoCodec* settings,
                     const Settings& /* settings */) override {
    if (!settings || settings->codecType != TypeOf(codec_) ||
        settings->width < 2 || settings->height < 2) {
      return WEBRTC_VIDEO_CODEC_ERR_PARAMETER;
    }
    Release();
    svc_ = webrtc::ScalableVideoControllerNoLayering();
    sequence_header_.clear();
    // Os encoders da placa recusam lado ímpar, e o WebRTC só arredonda ao reduzir
    // (2560x1380 em até 1920 dá 1920x1035).
    width_ = settings->width & ~1;
    height_ = settings->height & ~1;
    const SalinhaEncoderConfig config{
        .codec = codec_,
        .width = width_,
        .height = height_,
        .fps = static_cast<double>(std::max<uint32_t>(settings->maxFramerate, 1)),
        .target_bps = static_cast<uint64_t>(settings->startBitrate) * 1000,
    };
    encoder_ = api_->open(&config, this, &ExternalVideoEncoder::OnEncoded);
    return encoder_ ? WEBRTC_VIDEO_CODEC_OK : WEBRTC_VIDEO_CODEC_ERROR;
  }

  int32_t RegisterEncodeCompleteCallback(
      EncodedImageCallback* callback) override {
    webrtc::MutexLock lock(&mutex_);
    callback_ = callback;
    return WEBRTC_VIDEO_CODEC_OK;
  }

  int32_t Release() override {
    // `close` espera a thread do encoder: depois dele não vem mais quadro.
    if (void* encoder = std::exchange(encoder_, nullptr))
      api_->close(encoder);
    webrtc::MutexLock lock(&mutex_);
    pending_.clear();
    return WEBRTC_VIDEO_CODEC_OK;
  }

  int32_t Encode(const VideoFrame& frame,
                 const std::vector<VideoFrameType>* frame_types) override {
    if (!encoder_)
      return WEBRTC_VIDEO_CODEC_UNINITIALIZED;
    auto* buffer =
        frame.video_frame_buffer()->type() == VideoFrameBuffer::Type::kNative
            ? dynamic_cast<ExternalFrameBuffer*>(
                  frame.video_frame_buffer().get())
            : nullptr;
    // O quadro preto que o SDK manda antes do primeiro de verdade.
    if (!buffer) {
      Drop(frame.rtp_timestamp());
      return WEBRTC_VIDEO_CODEC_OK;
    }
    const bool key =
        frame_types && std::any_of(frame_types->begin(), frame_types->end(),
                                   [](VideoFrameType type) {
                                     return type ==
                                            VideoFrameType::kVideoFrameKey;
                                   });
    key_wanted_ = key_wanted_ || key;
    uint64_t id;
    {
      webrtc::MutexLock lock(&mutex_);
      id = next_id_++;
      // Sem os pixels: só o que a imagem codificada precisa dizer.
      pending_.push_back(Pending{id, frame.rtp_timestamp(), frame.ntp_time_ms(),
                                 frame.render_time_ms(), frame.rotation(),
                                 frame.color_space()});
    }
    const int32_t result = api_->encode(encoder_, buffer->slot(),
                                         &buffer->crop(), id, key_wanted_);
    if (result == 0) {
      key_wanted_ = false;
      return WEBRTC_VIDEO_CODEC_OK;
    }
    Take(id);
    // O do processador assume a partir deste quadro (Create, mais abaixo).
    if (result == kToSoftware)
      return WEBRTC_VIDEO_CODEC_FALLBACK_SOFTWARE;
    Drop(frame.rtp_timestamp());
    // Encoder morto: quem o implementa já avisou a live, que acaba.
    return result > 0 ? WEBRTC_VIDEO_CODEC_OK
                      : WEBRTC_VIDEO_CODEC_ENCODER_FAILURE;
  }

  void SetRates(const RateControlParameters& parameters) override {
    if (encoder_)
      api_->rates(encoder_, parameters.bitrate.get_sum_bps(),
                  parameters.framerate_fps);
  }

  EncoderInfo GetEncoderInfo() const override {
    EncoderInfo info;
    info.supports_native_handle = true;
    info.implementation_name = encoder_ ? api_->name(encoder_) : "Salinha";
    info.is_hardware_accelerated = true;
    info.has_trusted_rate_controller = true;
    info.supports_simulcast = false;
    // Com 2, o WebRTC cortaria a live para um múltiplo que servisse também à
    // camada de baixo (até 16). O lado par fica por conta do InitEncode.
    info.requested_resolution_alignment = 1;
    info.scaling_settings = VideoEncoder::ScalingSettings::kOff;
    info.preferred_pixel_formats = {VideoFrameBuffer::Type::kNative};
    return info;
  }

 private:
  struct Pending {
    uint64_t id;
    uint32_t rtp_timestamp;
    int64_t ntp_time_ms;
    int64_t render_time_ms;
    webrtc::VideoRotation rotation;
    std::optional<webrtc::ColorSpace> color_space;
  };

  static constexpr int32_t kToSoftware = -2;

  static void OnEncoded(void* sink, const SalinhaEncodedFrame* frame) {
    static_cast<ExternalVideoEncoder*>(sink)->Deliver(*frame);
  }

  std::optional<Pending> Take(uint64_t id) {
    webrtc::MutexLock lock(&mutex_);
    auto it = std::find_if(pending_.begin(), pending_.end(),
                           [id](const Pending& p) { return p.id == id; });
    if (it == pending_.end())
      return std::nullopt;
    Pending found = std::move(*it);
    pending_.erase(it);
    return found;
  }

  void Drop(uint32_t rtp_timestamp) {
    webrtc::MutexLock lock(&mutex_);
    if (callback_)
      callback_->OnFrameDropped(rtp_timestamp, /*spatial_id=*/0,
                                /*is_end_of_temporal_unit=*/true);
  }

  webrtc::scoped_refptr<EncodedImageBuffer> Payload(
      const SalinhaEncodedFrame& frame) {
    if (codec_ != kSalinhaAv1)
      return EncodedImageBuffer::Create(frame.data, frame.size);
    std::vector<uint8_t> payload(frame.data, frame.data + frame.size);
    livekit::av1::NormalizeForRtp(&payload);
    std::vector<uint8_t> header;
    if (livekit::av1::ExtractSequenceHeaderObu(payload.data(), payload.size(),
                                               &header)) {
      sequence_header_ = std::move(header);
    } else if (frame.key && !sequence_header_.empty()) {
      livekit::av1::EnsureSequenceHeaderOnKeyframe(&payload, sequence_header_);
    }
    return EncodedImageBuffer::Create(payload.data(), payload.size());
  }

  CodecSpecificInfo Specifics(bool key) {
    CodecSpecificInfo info;
    info.codecType = TypeOf(codec_);
    info.end_of_picture = true;
    if (codec_ == kSalinhaH264) {
      info.codecSpecific.H264.packetization_mode =
          webrtc::H264PacketizationMode::NonInterleaved;
    } else if (codec_ == kSalinhaAv1) {
      info.scalability_mode = webrtc::ScalabilityMode::kL1T1;
      auto layers = svc_.NextFrameConfig(/*restart=*/key);
      if (!layers.empty()) {
        info.generic_frame_info = svc_.OnEncodeDone(layers.front());
        if (layers.front().IsKeyframe())
          info.template_structure = svc_.DependencyStructure();
      }
    }
    return info;
  }

  void Deliver(const SalinhaEncodedFrame& frame) {
    std::optional<Pending> pending = Take(frame.id);
    if (!pending)
      return;
    if (!frame.data || frame.size == 0) {
      Drop(pending->rtp_timestamp);
      return;
    }
    EncodedImage image;
    image._encodedWidth = width_;
    image._encodedHeight = height_;
    image.SetRtpTimestamp(pending->rtp_timestamp);
    image.SetSimulcastIndex(0);
    image.ntp_time_ms_ = pending->ntp_time_ms;
    image.capture_time_ms_ = pending->render_time_ms;
    image.rotation_ = pending->rotation;
    image.content_type_ = webrtc::VideoContentType::SCREENSHARE;
    image.timing_.flags = webrtc::VideoSendTiming::kInvalid;
    image._frameType = frame.key ? VideoFrameType::kVideoFrameKey
                                 : VideoFrameType::kVideoFrameDelta;
    image.SetColorSpace(pending->color_space);
    image.SetEncodedData(Payload(frame));
    image.qp_ = frame.qp;
    CodecSpecificInfo info = Specifics(frame.key != 0);
    webrtc::MutexLock lock(&mutex_);
    if (callback_)
      callback_->OnEncodedImage(image, &info);
  }

  const SalinhaEncoderApi* const api_;
  const SalinhaCodec codec_;
  void* encoder_ = nullptr;
  uint32_t width_ = 0;
  uint32_t height_ = 0;
  bool key_wanted_ = false;
  // Só a thread do encoder usa.
  webrtc::ScalableVideoControllerNoLayering svc_;
  std::vector<uint8_t> sequence_header_;
  webrtc::Mutex mutex_;
  uint64_t next_id_ RTC_GUARDED_BY(mutex_) = 1;
  std::deque<Pending> pending_ RTC_GUARDED_BY(mutex_);
  EncodedImageCallback* callback_ RTC_GUARDED_BY(mutex_) = nullptr;
};

std::vector<SdpVideoFormat> FormatsOf(uint32_t codecs) {
  std::vector<SdpVideoFormat> formats;
  if (codecs & (1u << kSalinhaAv1)) {
    absl::InlinedVector<webrtc::ScalabilityMode, webrtc::kScalabilityModeCount>
        modes{webrtc::ScalabilityMode::kL1T1};
    formats.push_back(SdpVideoFormat(SdpVideoFormat::AV1Profile0(), modes));
  }
  if (codecs & (1u << kSalinhaH265))
    formats.push_back(SdpVideoFormat::H265());
  if (codecs & (1u << kSalinhaH264)) {
    // High e Constrained Baseline: os dois que o LiveKit responde (ADR 0049).
    for (const char* profile : {"64001f", "42e01f"}) {
      formats.push_back(SdpVideoFormat("H264",
                                       {{"profile-level-id", profile},
                                        {"level-asymmetry-allowed", "1"},
                                        {"packetization-mode", "1"}}));
    }
  }
  return formats;
}

class ExternalVideoEncoderFactory final : public webrtc::VideoEncoderFactory {
 public:
  explicit ExternalVideoEncoderFactory(const SalinhaEncoderApi* api)
      : api_(api), formats_(FormatsOf(api->codecs())) {}

  std::vector<SdpVideoFormat> GetSupportedFormats() const override {
    return formats_;
  }
  std::vector<SdpVideoFormat> GetImplementations() const override {
    return formats_;
  }

  std::unique_ptr<VideoEncoder> Create(const webrtc::Environment& env,
                                       const SdpVideoFormat& format) override {
    const auto codec = CodecOf(format);
    if (!codec || !format.IsCodecInList(formats_))
      return nullptr;
    auto external = std::make_unique<ExternalVideoEncoder>(api_, *codec);
#if defined(WEBRTC_USE_H264)
    // A reserva que a placa largar no meio da live segue pelo processador, sem quem
    // assiste perceber. Nos outros codecs não há quem assuma.
    if (*codec == kSalinhaH264) {
      return webrtc::CreateVideoEncoderSoftwareFallbackWrapper(
          env, webrtc::OpenH264EncoderTemplateAdapter::CreateEncoder(env, format),
          std::move(external), /*prefer_temporal_support=*/false);
    }
#endif
    if (!(api_->codecs() & (1u << *codec)))
      return nullptr;
    return external;
  }

 private:
  const SalinhaEncoderApi* const api_;
  const std::vector<SdpVideoFormat> formats_;
};

}  // namespace

std::unique_ptr<webrtc::VideoEncoderFactory>
CreateExternalVideoEncoderFactory() {
  const SalinhaEncoderApi* api = Api();
  return api ? std::make_unique<ExternalVideoEncoderFactory>(api) : nullptr;
}

webrtc::scoped_refptr<VideoFrameBuffer> CreateExternalFrameBuffer(
    int32_t slot,
    int width,
    int height) {
  return webrtc::make_ref_counted<ExternalFrameBuffer>(
      webrtc::make_ref_counted<Slot>(slot), SalinhaCrop{0, 0, width, height},
      width, height);
}

}  // namespace livekit_ffi
