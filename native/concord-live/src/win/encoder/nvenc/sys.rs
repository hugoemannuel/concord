//! Tipos da API NVENC 12.0 (driver 522 ou mais novo), gerados com o bindgen a
//! partir do `nvEncodeAPI.h` que vem no `webrtc-sys` (NVIDIA, licença MIT). Os
//! bitfields seguidos viraram um `u32` só (`bits`): posições em config.rs.
#![allow(warnings, clippy::all)]


#[derive(PartialEq, Eq, Copy, Clone, Debug, Hash)]
#[repr(C)]
pub struct __BindgenOpaqueArray<T>(pub T);
impl<T: Copy + Default, const N: usize> Default for __BindgenOpaqueArray<[T; N]> {
    fn default() -> Self {
        Self([<T as Default>::default(); N])
    }
}
#[derive(PartialEq, Eq, Copy, Clone, Debug, Hash)]
#[repr(C, align(8))]
pub struct __BindgenOpaqueArray8<T>(pub T);
impl<T: Copy + Default, const N: usize> Default for __BindgenOpaqueArray8<[T; N]> {
    fn default() -> Self {
        Self([<T as Default>::default(); N])
    }
}
#[repr(C)]
#[derive(Default, Copy, Clone)]
pub struct _GUID {
    pub Data1: ::std::os::raw::c_ulong,
    pub Data2: ::std::os::raw::c_ushort,
    pub Data3: ::std::os::raw::c_ushort,
    pub Data4: [::std::os::raw::c_uchar; 8usize],
}
pub type GUID = _GUID;
pub type NV_ENC_INPUT_PTR = *mut ::std::os::raw::c_void;
pub type NV_ENC_OUTPUT_PTR = *mut ::std::os::raw::c_void;
pub type NV_ENC_REGISTERED_PTR = *mut ::std::os::raw::c_void;
pub const NV_ENC_PARAMS_FRAME_FIELD_MODE_FRAME: _NV_ENC_PARAMS_FRAME_FIELD_MODE = 1;
pub const NV_ENC_PARAMS_FRAME_FIELD_MODE_FIELD: _NV_ENC_PARAMS_FRAME_FIELD_MODE = 2;
pub const NV_ENC_PARAMS_FRAME_FIELD_MODE_MBAFF: _NV_ENC_PARAMS_FRAME_FIELD_MODE = 3;
pub type _NV_ENC_PARAMS_FRAME_FIELD_MODE = ::std::os::raw::c_int;
pub use self::_NV_ENC_PARAMS_FRAME_FIELD_MODE as NV_ENC_PARAMS_FRAME_FIELD_MODE;
pub const NV_ENC_PARAMS_RC_CONSTQP: _NV_ENC_PARAMS_RC_MODE = 0;
pub const NV_ENC_PARAMS_RC_VBR: _NV_ENC_PARAMS_RC_MODE = 1;
pub const NV_ENC_PARAMS_RC_CBR: _NV_ENC_PARAMS_RC_MODE = 2;
pub const NV_ENC_PARAMS_RC_CBR_LOWDELAY_HQ: _NV_ENC_PARAMS_RC_MODE = 8;
pub const NV_ENC_PARAMS_RC_CBR_HQ: _NV_ENC_PARAMS_RC_MODE = 16;
pub const NV_ENC_PARAMS_RC_VBR_HQ: _NV_ENC_PARAMS_RC_MODE = 32;
pub type _NV_ENC_PARAMS_RC_MODE = ::std::os::raw::c_int;
pub use self::_NV_ENC_PARAMS_RC_MODE as NV_ENC_PARAMS_RC_MODE;
pub const NV_ENC_MULTI_PASS_DISABLED: _NV_ENC_MULTI_PASS = 0;
pub const NV_ENC_TWO_PASS_QUARTER_RESOLUTION: _NV_ENC_MULTI_PASS = 1;
pub const NV_ENC_TWO_PASS_FULL_RESOLUTION: _NV_ENC_MULTI_PASS = 2;
pub type _NV_ENC_MULTI_PASS = ::std::os::raw::c_int;
pub use self::_NV_ENC_MULTI_PASS as NV_ENC_MULTI_PASS;
pub const NV_ENC_QP_MAP_DISABLED: _NV_ENC_QP_MAP_MODE = 0;
pub const NV_ENC_QP_MAP_EMPHASIS: _NV_ENC_QP_MAP_MODE = 1;
pub const NV_ENC_QP_MAP_DELTA: _NV_ENC_QP_MAP_MODE = 2;
pub const NV_ENC_QP_MAP: _NV_ENC_QP_MAP_MODE = 3;
pub type _NV_ENC_QP_MAP_MODE = ::std::os::raw::c_int;
pub use self::_NV_ENC_QP_MAP_MODE as NV_ENC_QP_MAP_MODE;
pub const NV_ENC_PIC_STRUCT_FRAME: _NV_ENC_PIC_STRUCT = 1;
pub const NV_ENC_PIC_STRUCT_FIELD_TOP_BOTTOM: _NV_ENC_PIC_STRUCT = 2;
pub const NV_ENC_PIC_STRUCT_FIELD_BOTTOM_TOP: _NV_ENC_PIC_STRUCT = 3;
pub type _NV_ENC_PIC_STRUCT = ::std::os::raw::c_int;
pub use self::_NV_ENC_PIC_STRUCT as NV_ENC_PIC_STRUCT;
pub const NV_ENC_PIC_TYPE_P: _NV_ENC_PIC_TYPE = 0;
pub const NV_ENC_PIC_TYPE_B: _NV_ENC_PIC_TYPE = 1;
pub const NV_ENC_PIC_TYPE_I: _NV_ENC_PIC_TYPE = 2;
pub const NV_ENC_PIC_TYPE_IDR: _NV_ENC_PIC_TYPE = 3;
pub const NV_ENC_PIC_TYPE_BI: _NV_ENC_PIC_TYPE = 4;
pub const NV_ENC_PIC_TYPE_SKIPPED: _NV_ENC_PIC_TYPE = 5;
pub const NV_ENC_PIC_TYPE_INTRA_REFRESH: _NV_ENC_PIC_TYPE = 6;
pub const NV_ENC_PIC_TYPE_NONREF_P: _NV_ENC_PIC_TYPE = 7;
pub const NV_ENC_PIC_TYPE_UNKNOWN: _NV_ENC_PIC_TYPE = 255;
pub type _NV_ENC_PIC_TYPE = ::std::os::raw::c_int;
pub use self::_NV_ENC_PIC_TYPE as NV_ENC_PIC_TYPE;
pub const NV_ENC_MV_PRECISION_DEFAULT: _NV_ENC_MV_PRECISION = 0;
pub const NV_ENC_MV_PRECISION_FULL_PEL: _NV_ENC_MV_PRECISION = 1;
pub const NV_ENC_MV_PRECISION_HALF_PEL: _NV_ENC_MV_PRECISION = 2;
pub const NV_ENC_MV_PRECISION_QUARTER_PEL: _NV_ENC_MV_PRECISION = 3;
pub type _NV_ENC_MV_PRECISION = ::std::os::raw::c_int;
pub use self::_NV_ENC_MV_PRECISION as NV_ENC_MV_PRECISION;
pub const NV_ENC_BUFFER_FORMAT_UNDEFINED: _NV_ENC_BUFFER_FORMAT = 0;
pub const NV_ENC_BUFFER_FORMAT_NV12: _NV_ENC_BUFFER_FORMAT = 1;
pub const NV_ENC_BUFFER_FORMAT_YV12: _NV_ENC_BUFFER_FORMAT = 16;
pub const NV_ENC_BUFFER_FORMAT_IYUV: _NV_ENC_BUFFER_FORMAT = 256;
pub const NV_ENC_BUFFER_FORMAT_YUV444: _NV_ENC_BUFFER_FORMAT = 4096;
pub const NV_ENC_BUFFER_FORMAT_YUV420_10BIT: _NV_ENC_BUFFER_FORMAT = 65536;
pub const NV_ENC_BUFFER_FORMAT_YUV444_10BIT: _NV_ENC_BUFFER_FORMAT = 1048576;
pub const NV_ENC_BUFFER_FORMAT_ARGB: _NV_ENC_BUFFER_FORMAT = 16777216;
pub const NV_ENC_BUFFER_FORMAT_ARGB10: _NV_ENC_BUFFER_FORMAT = 33554432;
pub const NV_ENC_BUFFER_FORMAT_AYUV: _NV_ENC_BUFFER_FORMAT = 67108864;
pub const NV_ENC_BUFFER_FORMAT_ABGR: _NV_ENC_BUFFER_FORMAT = 268435456;
pub const NV_ENC_BUFFER_FORMAT_ABGR10: _NV_ENC_BUFFER_FORMAT = 536870912;
pub const NV_ENC_BUFFER_FORMAT_U8: _NV_ENC_BUFFER_FORMAT = 1073741824;
pub type _NV_ENC_BUFFER_FORMAT = ::std::os::raw::c_int;
pub use self::_NV_ENC_BUFFER_FORMAT as NV_ENC_BUFFER_FORMAT;
pub const NV_ENC_LEVEL_AUTOSELECT: _NV_ENC_LEVEL = 0;
pub const NV_ENC_LEVEL_H264_1: _NV_ENC_LEVEL = 10;
pub const NV_ENC_LEVEL_H264_1b: _NV_ENC_LEVEL = 9;
pub const NV_ENC_LEVEL_H264_11: _NV_ENC_LEVEL = 11;
pub const NV_ENC_LEVEL_H264_12: _NV_ENC_LEVEL = 12;
pub const NV_ENC_LEVEL_H264_13: _NV_ENC_LEVEL = 13;
pub const NV_ENC_LEVEL_H264_2: _NV_ENC_LEVEL = 20;
pub const NV_ENC_LEVEL_H264_21: _NV_ENC_LEVEL = 21;
pub const NV_ENC_LEVEL_H264_22: _NV_ENC_LEVEL = 22;
pub const NV_ENC_LEVEL_H264_3: _NV_ENC_LEVEL = 30;
pub const NV_ENC_LEVEL_H264_31: _NV_ENC_LEVEL = 31;
pub const NV_ENC_LEVEL_H264_32: _NV_ENC_LEVEL = 32;
pub const NV_ENC_LEVEL_H264_4: _NV_ENC_LEVEL = 40;
pub const NV_ENC_LEVEL_H264_41: _NV_ENC_LEVEL = 41;
pub const NV_ENC_LEVEL_H264_42: _NV_ENC_LEVEL = 42;
pub const NV_ENC_LEVEL_H264_5: _NV_ENC_LEVEL = 50;
pub const NV_ENC_LEVEL_H264_51: _NV_ENC_LEVEL = 51;
pub const NV_ENC_LEVEL_H264_52: _NV_ENC_LEVEL = 52;
pub const NV_ENC_LEVEL_H264_60: _NV_ENC_LEVEL = 60;
pub const NV_ENC_LEVEL_H264_61: _NV_ENC_LEVEL = 61;
pub const NV_ENC_LEVEL_H264_62: _NV_ENC_LEVEL = 62;
pub const NV_ENC_LEVEL_HEVC_1: _NV_ENC_LEVEL = 30;
pub const NV_ENC_LEVEL_HEVC_2: _NV_ENC_LEVEL = 60;
pub const NV_ENC_LEVEL_HEVC_21: _NV_ENC_LEVEL = 63;
pub const NV_ENC_LEVEL_HEVC_3: _NV_ENC_LEVEL = 90;
pub const NV_ENC_LEVEL_HEVC_31: _NV_ENC_LEVEL = 93;
pub const NV_ENC_LEVEL_HEVC_4: _NV_ENC_LEVEL = 120;
pub const NV_ENC_LEVEL_HEVC_41: _NV_ENC_LEVEL = 123;
pub const NV_ENC_LEVEL_HEVC_5: _NV_ENC_LEVEL = 150;
pub const NV_ENC_LEVEL_HEVC_51: _NV_ENC_LEVEL = 153;
pub const NV_ENC_LEVEL_HEVC_52: _NV_ENC_LEVEL = 156;
pub const NV_ENC_LEVEL_HEVC_6: _NV_ENC_LEVEL = 180;
pub const NV_ENC_LEVEL_HEVC_61: _NV_ENC_LEVEL = 183;
pub const NV_ENC_LEVEL_HEVC_62: _NV_ENC_LEVEL = 186;
pub const NV_ENC_TIER_HEVC_MAIN: _NV_ENC_LEVEL = 0;
pub const NV_ENC_TIER_HEVC_HIGH: _NV_ENC_LEVEL = 1;
pub const NV_ENC_LEVEL_AV1_2: _NV_ENC_LEVEL = 0;
pub const NV_ENC_LEVEL_AV1_21: _NV_ENC_LEVEL = 1;
pub const NV_ENC_LEVEL_AV1_22: _NV_ENC_LEVEL = 2;
pub const NV_ENC_LEVEL_AV1_23: _NV_ENC_LEVEL = 3;
pub const NV_ENC_LEVEL_AV1_3: _NV_ENC_LEVEL = 4;
pub const NV_ENC_LEVEL_AV1_31: _NV_ENC_LEVEL = 5;
pub const NV_ENC_LEVEL_AV1_32: _NV_ENC_LEVEL = 6;
pub const NV_ENC_LEVEL_AV1_33: _NV_ENC_LEVEL = 7;
pub const NV_ENC_LEVEL_AV1_4: _NV_ENC_LEVEL = 8;
pub const NV_ENC_LEVEL_AV1_41: _NV_ENC_LEVEL = 9;
pub const NV_ENC_LEVEL_AV1_42: _NV_ENC_LEVEL = 10;
pub const NV_ENC_LEVEL_AV1_43: _NV_ENC_LEVEL = 11;
pub const NV_ENC_LEVEL_AV1_5: _NV_ENC_LEVEL = 12;
pub const NV_ENC_LEVEL_AV1_51: _NV_ENC_LEVEL = 13;
pub const NV_ENC_LEVEL_AV1_52: _NV_ENC_LEVEL = 14;
pub const NV_ENC_LEVEL_AV1_53: _NV_ENC_LEVEL = 15;
pub const NV_ENC_LEVEL_AV1_6: _NV_ENC_LEVEL = 16;
pub const NV_ENC_LEVEL_AV1_61: _NV_ENC_LEVEL = 17;
pub const NV_ENC_LEVEL_AV1_62: _NV_ENC_LEVEL = 18;
pub const NV_ENC_LEVEL_AV1_63: _NV_ENC_LEVEL = 19;
pub const NV_ENC_LEVEL_AV1_7: _NV_ENC_LEVEL = 20;
pub const NV_ENC_LEVEL_AV1_71: _NV_ENC_LEVEL = 21;
pub const NV_ENC_LEVEL_AV1_72: _NV_ENC_LEVEL = 22;
pub const NV_ENC_LEVEL_AV1_73: _NV_ENC_LEVEL = 23;
pub const NV_ENC_LEVEL_AV1_AUTOSELECT: _NV_ENC_LEVEL = 24;
pub const NV_ENC_TIER_AV1_0: _NV_ENC_LEVEL = 0;
pub const NV_ENC_TIER_AV1_1: _NV_ENC_LEVEL = 1;
pub type _NV_ENC_LEVEL = ::std::os::raw::c_int;
pub use self::_NV_ENC_LEVEL as NV_ENC_LEVEL;
pub const NV_ENC_PIC_FLAG_FORCEINTRA: _NV_ENC_PIC_FLAGS = 1;
pub const NV_ENC_PIC_FLAG_FORCEIDR: _NV_ENC_PIC_FLAGS = 2;
pub const NV_ENC_PIC_FLAG_OUTPUT_SPSPPS: _NV_ENC_PIC_FLAGS = 4;
pub const NV_ENC_PIC_FLAG_EOS: _NV_ENC_PIC_FLAGS = 8;
pub type _NV_ENC_PIC_FLAGS = ::std::os::raw::c_int;
pub use self::_NV_ENC_PIC_FLAGS as NV_ENC_PIC_FLAGS;
pub const NV_ENC_MEMORY_HEAP_AUTOSELECT: _NV_ENC_MEMORY_HEAP = 0;
pub const NV_ENC_MEMORY_HEAP_VID: _NV_ENC_MEMORY_HEAP = 1;
pub const NV_ENC_MEMORY_HEAP_SYSMEM_CACHED: _NV_ENC_MEMORY_HEAP = 2;
pub const NV_ENC_MEMORY_HEAP_SYSMEM_UNCACHED: _NV_ENC_MEMORY_HEAP = 3;
pub type _NV_ENC_MEMORY_HEAP = ::std::os::raw::c_int;
pub use self::_NV_ENC_MEMORY_HEAP as NV_ENC_MEMORY_HEAP;
pub const NV_ENC_BFRAME_REF_MODE_DISABLED: _NV_ENC_BFRAME_REF_MODE = 0;
pub const NV_ENC_BFRAME_REF_MODE_EACH: _NV_ENC_BFRAME_REF_MODE = 1;
pub const NV_ENC_BFRAME_REF_MODE_MIDDLE: _NV_ENC_BFRAME_REF_MODE = 2;
pub type _NV_ENC_BFRAME_REF_MODE = ::std::os::raw::c_int;
pub use self::_NV_ENC_BFRAME_REF_MODE as NV_ENC_BFRAME_REF_MODE;
pub const NV_ENC_H264_ENTROPY_CODING_MODE_AUTOSELECT: _NV_ENC_H264_ENTROPY_CODING_MODE = 0;
pub const NV_ENC_H264_ENTROPY_CODING_MODE_CABAC: _NV_ENC_H264_ENTROPY_CODING_MODE = 1;
pub const NV_ENC_H264_ENTROPY_CODING_MODE_CAVLC: _NV_ENC_H264_ENTROPY_CODING_MODE = 2;
pub type _NV_ENC_H264_ENTROPY_CODING_MODE = ::std::os::raw::c_int;
pub use self::_NV_ENC_H264_ENTROPY_CODING_MODE as NV_ENC_H264_ENTROPY_CODING_MODE;
pub const NV_ENC_H264_BDIRECT_MODE_AUTOSELECT: _NV_ENC_H264_BDIRECT_MODE = 0;
pub const NV_ENC_H264_BDIRECT_MODE_DISABLE: _NV_ENC_H264_BDIRECT_MODE = 1;
pub const NV_ENC_H264_BDIRECT_MODE_TEMPORAL: _NV_ENC_H264_BDIRECT_MODE = 2;
pub const NV_ENC_H264_BDIRECT_MODE_SPATIAL: _NV_ENC_H264_BDIRECT_MODE = 3;
pub type _NV_ENC_H264_BDIRECT_MODE = ::std::os::raw::c_int;
pub use self::_NV_ENC_H264_BDIRECT_MODE as NV_ENC_H264_BDIRECT_MODE;
pub const NV_ENC_H264_FMO_AUTOSELECT: _NV_ENC_H264_FMO_MODE = 0;
pub const NV_ENC_H264_FMO_ENABLE: _NV_ENC_H264_FMO_MODE = 1;
pub const NV_ENC_H264_FMO_DISABLE: _NV_ENC_H264_FMO_MODE = 2;
pub type _NV_ENC_H264_FMO_MODE = ::std::os::raw::c_int;
pub use self::_NV_ENC_H264_FMO_MODE as NV_ENC_H264_FMO_MODE;
pub const NV_ENC_H264_ADAPTIVE_TRANSFORM_AUTOSELECT: _NV_ENC_H264_ADAPTIVE_TRANSFORM_MODE = 0;
pub const NV_ENC_H264_ADAPTIVE_TRANSFORM_DISABLE: _NV_ENC_H264_ADAPTIVE_TRANSFORM_MODE = 1;
pub const NV_ENC_H264_ADAPTIVE_TRANSFORM_ENABLE: _NV_ENC_H264_ADAPTIVE_TRANSFORM_MODE = 2;
pub type _NV_ENC_H264_ADAPTIVE_TRANSFORM_MODE = ::std::os::raw::c_int;
pub use self::_NV_ENC_H264_ADAPTIVE_TRANSFORM_MODE as NV_ENC_H264_ADAPTIVE_TRANSFORM_MODE;
pub const NV_ENC_STEREO_PACKING_MODE_NONE: _NV_ENC_STEREO_PACKING_MODE = 0;
pub const NV_ENC_STEREO_PACKING_MODE_CHECKERBOARD: _NV_ENC_STEREO_PACKING_MODE = 1;
pub const NV_ENC_STEREO_PACKING_MODE_COLINTERLEAVE: _NV_ENC_STEREO_PACKING_MODE = 2;
pub const NV_ENC_STEREO_PACKING_MODE_ROWINTERLEAVE: _NV_ENC_STEREO_PACKING_MODE = 3;
pub const NV_ENC_STEREO_PACKING_MODE_SIDEBYSIDE: _NV_ENC_STEREO_PACKING_MODE = 4;
pub const NV_ENC_STEREO_PACKING_MODE_TOPBOTTOM: _NV_ENC_STEREO_PACKING_MODE = 5;
pub const NV_ENC_STEREO_PACKING_MODE_FRAMESEQ: _NV_ENC_STEREO_PACKING_MODE = 6;
pub type _NV_ENC_STEREO_PACKING_MODE = ::std::os::raw::c_int;
pub use self::_NV_ENC_STEREO_PACKING_MODE as NV_ENC_STEREO_PACKING_MODE;
pub const NV_ENC_INPUT_RESOURCE_TYPE_DIRECTX: _NV_ENC_INPUT_RESOURCE_TYPE = 0;
pub const NV_ENC_INPUT_RESOURCE_TYPE_CUDADEVICEPTR: _NV_ENC_INPUT_RESOURCE_TYPE = 1;
pub const NV_ENC_INPUT_RESOURCE_TYPE_CUDAARRAY: _NV_ENC_INPUT_RESOURCE_TYPE = 2;
pub const NV_ENC_INPUT_RESOURCE_TYPE_OPENGL_TEX: _NV_ENC_INPUT_RESOURCE_TYPE = 3;
pub type _NV_ENC_INPUT_RESOURCE_TYPE = ::std::os::raw::c_int;
pub use self::_NV_ENC_INPUT_RESOURCE_TYPE as NV_ENC_INPUT_RESOURCE_TYPE;
pub const NV_ENC_INPUT_IMAGE: _NV_ENC_BUFFER_USAGE = 0;
pub const NV_ENC_OUTPUT_MOTION_VECTOR: _NV_ENC_BUFFER_USAGE = 1;
pub const NV_ENC_OUTPUT_BITSTREAM: _NV_ENC_BUFFER_USAGE = 2;
pub type _NV_ENC_BUFFER_USAGE = ::std::os::raw::c_int;
pub use self::_NV_ENC_BUFFER_USAGE as NV_ENC_BUFFER_USAGE;
pub const NV_ENC_DEVICE_TYPE_DIRECTX: _NV_ENC_DEVICE_TYPE = 0;
pub const NV_ENC_DEVICE_TYPE_CUDA: _NV_ENC_DEVICE_TYPE = 1;
pub const NV_ENC_DEVICE_TYPE_OPENGL: _NV_ENC_DEVICE_TYPE = 2;
pub type _NV_ENC_DEVICE_TYPE = ::std::os::raw::c_int;
pub use self::_NV_ENC_DEVICE_TYPE as NV_ENC_DEVICE_TYPE;
pub const NV_ENC_NUM_REF_FRAMES_AUTOSELECT: _NV_ENC_NUM_REF_FRAMES = 0;
pub const NV_ENC_NUM_REF_FRAMES_1: _NV_ENC_NUM_REF_FRAMES = 1;
pub const NV_ENC_NUM_REF_FRAMES_2: _NV_ENC_NUM_REF_FRAMES = 2;
pub const NV_ENC_NUM_REF_FRAMES_3: _NV_ENC_NUM_REF_FRAMES = 3;
pub const NV_ENC_NUM_REF_FRAMES_4: _NV_ENC_NUM_REF_FRAMES = 4;
pub const NV_ENC_NUM_REF_FRAMES_5: _NV_ENC_NUM_REF_FRAMES = 5;
pub const NV_ENC_NUM_REF_FRAMES_6: _NV_ENC_NUM_REF_FRAMES = 6;
pub const NV_ENC_NUM_REF_FRAMES_7: _NV_ENC_NUM_REF_FRAMES = 7;
pub type _NV_ENC_NUM_REF_FRAMES = ::std::os::raw::c_int;
pub use self::_NV_ENC_NUM_REF_FRAMES as NV_ENC_NUM_REF_FRAMES;
pub const NV_ENC_CAPS_NUM_MAX_BFRAMES: _NV_ENC_CAPS = 0;
pub const NV_ENC_CAPS_SUPPORTED_RATECONTROL_MODES: _NV_ENC_CAPS = 1;
pub const NV_ENC_CAPS_SUPPORT_FIELD_ENCODING: _NV_ENC_CAPS = 2;
pub const NV_ENC_CAPS_SUPPORT_MONOCHROME: _NV_ENC_CAPS = 3;
pub const NV_ENC_CAPS_SUPPORT_FMO: _NV_ENC_CAPS = 4;
pub const NV_ENC_CAPS_SUPPORT_QPELMV: _NV_ENC_CAPS = 5;
pub const NV_ENC_CAPS_SUPPORT_BDIRECT_MODE: _NV_ENC_CAPS = 6;
pub const NV_ENC_CAPS_SUPPORT_CABAC: _NV_ENC_CAPS = 7;
pub const NV_ENC_CAPS_SUPPORT_ADAPTIVE_TRANSFORM: _NV_ENC_CAPS = 8;
pub const NV_ENC_CAPS_SUPPORT_STEREO_MVC: _NV_ENC_CAPS = 9;
pub const NV_ENC_CAPS_NUM_MAX_TEMPORAL_LAYERS: _NV_ENC_CAPS = 10;
pub const NV_ENC_CAPS_SUPPORT_HIERARCHICAL_PFRAMES: _NV_ENC_CAPS = 11;
pub const NV_ENC_CAPS_SUPPORT_HIERARCHICAL_BFRAMES: _NV_ENC_CAPS = 12;
pub const NV_ENC_CAPS_LEVEL_MAX: _NV_ENC_CAPS = 13;
pub const NV_ENC_CAPS_LEVEL_MIN: _NV_ENC_CAPS = 14;
pub const NV_ENC_CAPS_SEPARATE_COLOUR_PLANE: _NV_ENC_CAPS = 15;
pub const NV_ENC_CAPS_WIDTH_MAX: _NV_ENC_CAPS = 16;
pub const NV_ENC_CAPS_HEIGHT_MAX: _NV_ENC_CAPS = 17;
pub const NV_ENC_CAPS_SUPPORT_TEMPORAL_SVC: _NV_ENC_CAPS = 18;
pub const NV_ENC_CAPS_SUPPORT_DYN_RES_CHANGE: _NV_ENC_CAPS = 19;
pub const NV_ENC_CAPS_SUPPORT_DYN_BITRATE_CHANGE: _NV_ENC_CAPS = 20;
pub const NV_ENC_CAPS_SUPPORT_DYN_FORCE_CONSTQP: _NV_ENC_CAPS = 21;
pub const NV_ENC_CAPS_SUPPORT_DYN_RCMODE_CHANGE: _NV_ENC_CAPS = 22;
pub const NV_ENC_CAPS_SUPPORT_SUBFRAME_READBACK: _NV_ENC_CAPS = 23;
pub const NV_ENC_CAPS_SUPPORT_CONSTRAINED_ENCODING: _NV_ENC_CAPS = 24;
pub const NV_ENC_CAPS_SUPPORT_INTRA_REFRESH: _NV_ENC_CAPS = 25;
pub const NV_ENC_CAPS_SUPPORT_CUSTOM_VBV_BUF_SIZE: _NV_ENC_CAPS = 26;
pub const NV_ENC_CAPS_SUPPORT_DYNAMIC_SLICE_MODE: _NV_ENC_CAPS = 27;
pub const NV_ENC_CAPS_SUPPORT_REF_PIC_INVALIDATION: _NV_ENC_CAPS = 28;
pub const NV_ENC_CAPS_PREPROC_SUPPORT: _NV_ENC_CAPS = 29;
pub const NV_ENC_CAPS_ASYNC_ENCODE_SUPPORT: _NV_ENC_CAPS = 30;
pub const NV_ENC_CAPS_MB_NUM_MAX: _NV_ENC_CAPS = 31;
pub const NV_ENC_CAPS_MB_PER_SEC_MAX: _NV_ENC_CAPS = 32;
pub const NV_ENC_CAPS_SUPPORT_YUV444_ENCODE: _NV_ENC_CAPS = 33;
pub const NV_ENC_CAPS_SUPPORT_LOSSLESS_ENCODE: _NV_ENC_CAPS = 34;
pub const NV_ENC_CAPS_SUPPORT_SAO: _NV_ENC_CAPS = 35;
pub const NV_ENC_CAPS_SUPPORT_MEONLY_MODE: _NV_ENC_CAPS = 36;
pub const NV_ENC_CAPS_SUPPORT_LOOKAHEAD: _NV_ENC_CAPS = 37;
pub const NV_ENC_CAPS_SUPPORT_TEMPORAL_AQ: _NV_ENC_CAPS = 38;
pub const NV_ENC_CAPS_SUPPORT_10BIT_ENCODE: _NV_ENC_CAPS = 39;
pub const NV_ENC_CAPS_NUM_MAX_LTR_FRAMES: _NV_ENC_CAPS = 40;
pub const NV_ENC_CAPS_SUPPORT_WEIGHTED_PREDICTION: _NV_ENC_CAPS = 41;
pub const NV_ENC_CAPS_DYNAMIC_QUERY_ENCODER_CAPACITY: _NV_ENC_CAPS = 42;
pub const NV_ENC_CAPS_SUPPORT_BFRAME_REF_MODE: _NV_ENC_CAPS = 43;
pub const NV_ENC_CAPS_SUPPORT_EMPHASIS_LEVEL_MAP: _NV_ENC_CAPS = 44;
pub const NV_ENC_CAPS_WIDTH_MIN: _NV_ENC_CAPS = 45;
pub const NV_ENC_CAPS_HEIGHT_MIN: _NV_ENC_CAPS = 46;
pub const NV_ENC_CAPS_SUPPORT_MULTIPLE_REF_FRAMES: _NV_ENC_CAPS = 47;
pub const NV_ENC_CAPS_SUPPORT_ALPHA_LAYER_ENCODING: _NV_ENC_CAPS = 48;
pub const NV_ENC_CAPS_NUM_ENCODER_ENGINES: _NV_ENC_CAPS = 49;
pub const NV_ENC_CAPS_SINGLE_SLICE_INTRA_REFRESH: _NV_ENC_CAPS = 50;
pub const NV_ENC_CAPS_EXPOSED_COUNT: _NV_ENC_CAPS = 51;
pub type _NV_ENC_CAPS = ::std::os::raw::c_int;
pub use self::_NV_ENC_CAPS as NV_ENC_CAPS;
pub const NV_ENC_HEVC_CUSIZE_AUTOSELECT: _NV_ENC_HEVC_CUSIZE = 0;
pub const NV_ENC_HEVC_CUSIZE_8x8: _NV_ENC_HEVC_CUSIZE = 1;
pub const NV_ENC_HEVC_CUSIZE_16x16: _NV_ENC_HEVC_CUSIZE = 2;
pub const NV_ENC_HEVC_CUSIZE_32x32: _NV_ENC_HEVC_CUSIZE = 3;
pub const NV_ENC_HEVC_CUSIZE_64x64: _NV_ENC_HEVC_CUSIZE = 4;
pub type _NV_ENC_HEVC_CUSIZE = ::std::os::raw::c_int;
pub use self::_NV_ENC_HEVC_CUSIZE as NV_ENC_HEVC_CUSIZE;
pub const NV_ENC_AV1_PART_SIZE_AUTOSELECT: _NV_ENC_AV1_PART_SIZE = 0;
pub const NV_ENC_AV1_PART_SIZE_4x4: _NV_ENC_AV1_PART_SIZE = 1;
pub const NV_ENC_AV1_PART_SIZE_8x8: _NV_ENC_AV1_PART_SIZE = 2;
pub const NV_ENC_AV1_PART_SIZE_16x16: _NV_ENC_AV1_PART_SIZE = 3;
pub const NV_ENC_AV1_PART_SIZE_32x32: _NV_ENC_AV1_PART_SIZE = 4;
pub const NV_ENC_AV1_PART_SIZE_64x64: _NV_ENC_AV1_PART_SIZE = 5;
pub type _NV_ENC_AV1_PART_SIZE = ::std::os::raw::c_int;
pub use self::_NV_ENC_AV1_PART_SIZE as NV_ENC_AV1_PART_SIZE;
pub const NV_ENC_VUI_VIDEO_FORMAT_COMPONENT: _NV_ENC_VUI_VIDEO_FORMAT = 0;
pub const NV_ENC_VUI_VIDEO_FORMAT_PAL: _NV_ENC_VUI_VIDEO_FORMAT = 1;
pub const NV_ENC_VUI_VIDEO_FORMAT_NTSC: _NV_ENC_VUI_VIDEO_FORMAT = 2;
pub const NV_ENC_VUI_VIDEO_FORMAT_SECAM: _NV_ENC_VUI_VIDEO_FORMAT = 3;
pub const NV_ENC_VUI_VIDEO_FORMAT_MAC: _NV_ENC_VUI_VIDEO_FORMAT = 4;
pub const NV_ENC_VUI_VIDEO_FORMAT_UNSPECIFIED: _NV_ENC_VUI_VIDEO_FORMAT = 5;
pub type _NV_ENC_VUI_VIDEO_FORMAT = ::std::os::raw::c_int;
pub use self::_NV_ENC_VUI_VIDEO_FORMAT as NV_ENC_VUI_VIDEO_FORMAT;
pub const NV_ENC_VUI_COLOR_PRIMARIES_UNDEFINED: _NV_ENC_VUI_COLOR_PRIMARIES = 0;
pub const NV_ENC_VUI_COLOR_PRIMARIES_BT709: _NV_ENC_VUI_COLOR_PRIMARIES = 1;
pub const NV_ENC_VUI_COLOR_PRIMARIES_UNSPECIFIED: _NV_ENC_VUI_COLOR_PRIMARIES = 2;
pub const NV_ENC_VUI_COLOR_PRIMARIES_RESERVED: _NV_ENC_VUI_COLOR_PRIMARIES = 3;
pub const NV_ENC_VUI_COLOR_PRIMARIES_BT470M: _NV_ENC_VUI_COLOR_PRIMARIES = 4;
pub const NV_ENC_VUI_COLOR_PRIMARIES_BT470BG: _NV_ENC_VUI_COLOR_PRIMARIES = 5;
pub const NV_ENC_VUI_COLOR_PRIMARIES_SMPTE170M: _NV_ENC_VUI_COLOR_PRIMARIES = 6;
pub const NV_ENC_VUI_COLOR_PRIMARIES_SMPTE240M: _NV_ENC_VUI_COLOR_PRIMARIES = 7;
pub const NV_ENC_VUI_COLOR_PRIMARIES_FILM: _NV_ENC_VUI_COLOR_PRIMARIES = 8;
pub const NV_ENC_VUI_COLOR_PRIMARIES_BT2020: _NV_ENC_VUI_COLOR_PRIMARIES = 9;
pub const NV_ENC_VUI_COLOR_PRIMARIES_SMPTE428: _NV_ENC_VUI_COLOR_PRIMARIES = 10;
pub const NV_ENC_VUI_COLOR_PRIMARIES_SMPTE431: _NV_ENC_VUI_COLOR_PRIMARIES = 11;
pub const NV_ENC_VUI_COLOR_PRIMARIES_SMPTE432: _NV_ENC_VUI_COLOR_PRIMARIES = 12;
pub const NV_ENC_VUI_COLOR_PRIMARIES_JEDEC_P22: _NV_ENC_VUI_COLOR_PRIMARIES = 22;
pub type _NV_ENC_VUI_COLOR_PRIMARIES = ::std::os::raw::c_int;
pub use self::_NV_ENC_VUI_COLOR_PRIMARIES as NV_ENC_VUI_COLOR_PRIMARIES;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_UNDEFINED: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 0;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_BT709: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 1;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_UNSPECIFIED: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 2;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_RESERVED: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 3;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_BT470M: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 4;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_BT470BG: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 5;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_SMPTE170M: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 6;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_SMPTE240M: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 7;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_LINEAR: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 8;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_LOG: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 9;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_LOG_SQRT: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 10;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_IEC61966_2_4: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 11;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_BT1361_ECG: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 12;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_SRGB: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 13;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_BT2020_10: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 14;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_BT2020_12: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 15;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_SMPTE2084: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 16;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_SMPTE428: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 17;
pub const NV_ENC_VUI_TRANSFER_CHARACTERISTIC_ARIB_STD_B67: _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = 18;
pub type _NV_ENC_VUI_TRANSFER_CHARACTERISTIC = ::std::os::raw::c_int;
pub use self::_NV_ENC_VUI_TRANSFER_CHARACTERISTIC as NV_ENC_VUI_TRANSFER_CHARACTERISTIC;
pub const NV_ENC_VUI_MATRIX_COEFFS_RGB: _NV_ENC_VUI_MATRIX_COEFFS = 0;
pub const NV_ENC_VUI_MATRIX_COEFFS_BT709: _NV_ENC_VUI_MATRIX_COEFFS = 1;
pub const NV_ENC_VUI_MATRIX_COEFFS_UNSPECIFIED: _NV_ENC_VUI_MATRIX_COEFFS = 2;
pub const NV_ENC_VUI_MATRIX_COEFFS_RESERVED: _NV_ENC_VUI_MATRIX_COEFFS = 3;
pub const NV_ENC_VUI_MATRIX_COEFFS_FCC: _NV_ENC_VUI_MATRIX_COEFFS = 4;
pub const NV_ENC_VUI_MATRIX_COEFFS_BT470BG: _NV_ENC_VUI_MATRIX_COEFFS = 5;
pub const NV_ENC_VUI_MATRIX_COEFFS_SMPTE170M: _NV_ENC_VUI_MATRIX_COEFFS = 6;
pub const NV_ENC_VUI_MATRIX_COEFFS_SMPTE240M: _NV_ENC_VUI_MATRIX_COEFFS = 7;
pub const NV_ENC_VUI_MATRIX_COEFFS_YCGCO: _NV_ENC_VUI_MATRIX_COEFFS = 8;
pub const NV_ENC_VUI_MATRIX_COEFFS_BT2020_NCL: _NV_ENC_VUI_MATRIX_COEFFS = 9;
pub const NV_ENC_VUI_MATRIX_COEFFS_BT2020_CL: _NV_ENC_VUI_MATRIX_COEFFS = 10;
pub const NV_ENC_VUI_MATRIX_COEFFS_SMPTE2085: _NV_ENC_VUI_MATRIX_COEFFS = 11;
pub type _NV_ENC_VUI_MATRIX_COEFFS = ::std::os::raw::c_int;
pub use self::_NV_ENC_VUI_MATRIX_COEFFS as NV_ENC_VUI_MATRIX_COEFFS;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_CAPS_PARAM {
    pub version: u32,
    pub capsToQuery: NV_ENC_CAPS,
    pub reserved: [u32; 62usize],
}
impl Default for _NV_ENC_CAPS_PARAM {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_CAPS_PARAM = _NV_ENC_CAPS_PARAM;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_CREATE_BITSTREAM_BUFFER {
    pub version: u32,
    pub size: u32,
    pub memoryHeap: NV_ENC_MEMORY_HEAP,
    pub reserved: u32,
    pub bitstreamBuffer: NV_ENC_OUTPUT_PTR,
    pub bitstreamBufferPtr: *mut ::std::os::raw::c_void,
    pub reserved1: [u32; 58usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 64usize],
}
impl Default for _NV_ENC_CREATE_BITSTREAM_BUFFER {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_CREATE_BITSTREAM_BUFFER = _NV_ENC_CREATE_BITSTREAM_BUFFER;
#[repr(C)]
#[derive(Default, Copy, Clone)]
pub struct _NV_ENC_QP {
    pub qpInterP: u32,
    pub qpInterB: u32,
    pub qpIntra: u32,
}
pub type NV_ENC_QP = _NV_ENC_QP;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_RC_PARAMS {
    pub version: u32,
    pub rateControlMode: NV_ENC_PARAMS_RC_MODE,
    pub constQP: NV_ENC_QP,
    pub averageBitRate: u32,
    pub maxBitRate: u32,
    pub vbvBufferSize: u32,
    pub vbvInitialDelay: u32,
    pub bits: u32,
    pub minQP: NV_ENC_QP,
    pub maxQP: NV_ENC_QP,
    pub initialRCQP: NV_ENC_QP,
    pub temporallayerIdxMask: u32,
    pub temporalLayerQP: [u8; 8usize],
    pub targetQuality: u8,
    pub targetQualityLSB: u8,
    pub lookaheadDepth: u16,
    pub lowDelayKeyFrameScale: u8,
    pub yDcQPIndexOffset: i8,
    pub uDcQPIndexOffset: i8,
    pub vDcQPIndexOffset: i8,
    pub qpMapMode: NV_ENC_QP_MAP_MODE,
    pub multiPass: NV_ENC_MULTI_PASS,
    pub alphaLayerBitrateRatio: u32,
    pub cbQPIndexOffset: i8,
    pub crQPIndexOffset: i8,
    pub reserved2: u16,
    pub reserved: [u32; 4usize],
}
impl Default for _NV_ENC_RC_PARAMS {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_RC_PARAMS = _NV_ENC_RC_PARAMS;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_CONFIG_H264_VUI_PARAMETERS {
    pub overscanInfoPresentFlag: u32,
    pub overscanInfo: u32,
    pub videoSignalTypePresentFlag: u32,
    pub videoFormat: NV_ENC_VUI_VIDEO_FORMAT,
    pub videoFullRangeFlag: u32,
    pub colourDescriptionPresentFlag: u32,
    pub colourPrimaries: NV_ENC_VUI_COLOR_PRIMARIES,
    pub transferCharacteristics: NV_ENC_VUI_TRANSFER_CHARACTERISTIC,
    pub colourMatrix: NV_ENC_VUI_MATRIX_COEFFS,
    pub chromaSampleLocationFlag: u32,
    pub chromaSampleLocationTop: u32,
    pub chromaSampleLocationBot: u32,
    pub bitstreamRestrictionFlag: u32,
    pub timingInfoPresentFlag: u32,
    pub numUnitInTicks: u32,
    pub timeScale: u32,
    pub reserved: [u32; 12usize],
}
impl Default for _NV_ENC_CONFIG_H264_VUI_PARAMETERS {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_CONFIG_H264_VUI_PARAMETERS = _NV_ENC_CONFIG_H264_VUI_PARAMETERS;
pub type NV_ENC_CONFIG_HEVC_VUI_PARAMETERS = NV_ENC_CONFIG_H264_VUI_PARAMETERS;
pub type NVENC_EXTERNAL_ME_HINT_COUNTS_PER_BLOCKTYPE = __BindgenOpaqueArray<[u32; 4usize]>;
pub type NVENC_EXTERNAL_ME_HINT = u32;
pub type NVENC_EXTERNAL_ME_SB_HINT = __BindgenOpaqueArray<[u16; 3usize]>;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_CONFIG_H264 {
    pub bits: u32,
    pub level: u32,
    pub idrPeriod: u32,
    pub separateColourPlaneFlag: u32,
    pub disableDeblockingFilterIDC: u32,
    pub numTemporalLayers: u32,
    pub spsId: u32,
    pub ppsId: u32,
    pub adaptiveTransformMode: NV_ENC_H264_ADAPTIVE_TRANSFORM_MODE,
    pub fmoMode: NV_ENC_H264_FMO_MODE,
    pub bdirectMode: NV_ENC_H264_BDIRECT_MODE,
    pub entropyCodingMode: NV_ENC_H264_ENTROPY_CODING_MODE,
    pub stereoMode: NV_ENC_STEREO_PACKING_MODE,
    pub intraRefreshPeriod: u32,
    pub intraRefreshCnt: u32,
    pub maxNumRefFrames: u32,
    pub sliceMode: u32,
    pub sliceModeData: u32,
    pub h264VUIParameters: NV_ENC_CONFIG_H264_VUI_PARAMETERS,
    pub ltrNumFrames: u32,
    pub ltrTrustMode: u32,
    pub chromaFormatIDC: u32,
    pub maxTemporalLayers: u32,
    pub useBFramesAsRef: NV_ENC_BFRAME_REF_MODE,
    pub numRefL0: NV_ENC_NUM_REF_FRAMES,
    pub numRefL1: NV_ENC_NUM_REF_FRAMES,
    pub reserved1: [u32; 267usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 64usize],
}
impl Default for _NV_ENC_CONFIG_H264 {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_CONFIG_H264 = _NV_ENC_CONFIG_H264;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_CONFIG_HEVC {
    pub level: u32,
    pub tier: u32,
    pub minCUSize: NV_ENC_HEVC_CUSIZE,
    pub maxCUSize: NV_ENC_HEVC_CUSIZE,
    pub bits: u32,
    pub idrPeriod: u32,
    pub intraRefreshPeriod: u32,
    pub intraRefreshCnt: u32,
    pub maxNumRefFramesInDPB: u32,
    pub ltrNumFrames: u32,
    pub vpsId: u32,
    pub spsId: u32,
    pub ppsId: u32,
    pub sliceMode: u32,
    pub sliceModeData: u32,
    pub maxTemporalLayersMinus1: u32,
    pub hevcVUIParameters: NV_ENC_CONFIG_HEVC_VUI_PARAMETERS,
    pub ltrTrustMode: u32,
    pub useBFramesAsRef: NV_ENC_BFRAME_REF_MODE,
    pub numRefL0: NV_ENC_NUM_REF_FRAMES,
    pub numRefL1: NV_ENC_NUM_REF_FRAMES,
    pub reserved1: [u32; 214usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 64usize],
}
impl Default for _NV_ENC_CONFIG_HEVC {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_CONFIG_HEVC = _NV_ENC_CONFIG_HEVC;
pub type NV_ENC_FILM_GRAIN_PARAMS_AV1 = __BindgenOpaqueArray<[u32; 39usize]>;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_CONFIG_AV1 {
    pub level: u32,
    pub tier: u32,
    pub minPartSize: NV_ENC_AV1_PART_SIZE,
    pub maxPartSize: NV_ENC_AV1_PART_SIZE,
    pub bits: u32,
    pub idrPeriod: u32,
    pub intraRefreshPeriod: u32,
    pub intraRefreshCnt: u32,
    pub maxNumRefFramesInDPB: u32,
    pub numTileColumns: u32,
    pub numTileRows: u32,
    pub tileWidths: *mut u32,
    pub tileHeights: *mut u32,
    pub maxTemporalLayersMinus1: u32,
    pub colorPrimaries: NV_ENC_VUI_COLOR_PRIMARIES,
    pub transferCharacteristics: NV_ENC_VUI_TRANSFER_CHARACTERISTIC,
    pub matrixCoefficients: NV_ENC_VUI_MATRIX_COEFFS,
    pub colorRange: u32,
    pub chromaSamplePosition: u32,
    pub useBFramesAsRef: NV_ENC_BFRAME_REF_MODE,
    pub filmGrainParams: *mut NV_ENC_FILM_GRAIN_PARAMS_AV1,
    pub numFwdRefs: NV_ENC_NUM_REF_FRAMES,
    pub numBwdRefs: NV_ENC_NUM_REF_FRAMES,
    pub reserved1: [u32; 235usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 62usize],
}
impl Default for _NV_ENC_CONFIG_AV1 {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_CONFIG_AV1 = _NV_ENC_CONFIG_AV1;
pub type NV_ENC_CONFIG_H264_MEONLY = __BindgenOpaqueArray8<[u8; 1536usize]>;
pub type NV_ENC_CONFIG_HEVC_MEONLY = __BindgenOpaqueArray8<[u8; 1536usize]>;
#[repr(C)]
#[derive(Copy, Clone)]
pub union _NV_ENC_CODEC_CONFIG {
    pub h264Config: NV_ENC_CONFIG_H264,
    pub hevcConfig: NV_ENC_CONFIG_HEVC,
    pub av1Config: NV_ENC_CONFIG_AV1,
    pub h264MeOnlyConfig: NV_ENC_CONFIG_H264_MEONLY,
    pub hevcMeOnlyConfig: NV_ENC_CONFIG_HEVC_MEONLY,
    pub reserved: [u32; 320usize],
}
impl Default for _NV_ENC_CODEC_CONFIG {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_CODEC_CONFIG = _NV_ENC_CODEC_CONFIG;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_CONFIG {
    pub version: u32,
    pub profileGUID: GUID,
    pub gopLength: u32,
    pub frameIntervalP: i32,
    pub monoChromeEncoding: u32,
    pub frameFieldMode: NV_ENC_PARAMS_FRAME_FIELD_MODE,
    pub mvPrecision: NV_ENC_MV_PRECISION,
    pub rcParams: NV_ENC_RC_PARAMS,
    pub encodeCodecConfig: NV_ENC_CODEC_CONFIG,
    pub reserved: [u32; 278usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 64usize],
}
impl Default for _NV_ENC_CONFIG {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_CONFIG = _NV_ENC_CONFIG;
pub const NV_ENC_TUNING_INFO_UNDEFINED: NV_ENC_TUNING_INFO = 0;
pub const NV_ENC_TUNING_INFO_HIGH_QUALITY: NV_ENC_TUNING_INFO = 1;
pub const NV_ENC_TUNING_INFO_LOW_LATENCY: NV_ENC_TUNING_INFO = 2;
pub const NV_ENC_TUNING_INFO_ULTRA_LOW_LATENCY: NV_ENC_TUNING_INFO = 3;
pub const NV_ENC_TUNING_INFO_LOSSLESS: NV_ENC_TUNING_INFO = 4;
pub const NV_ENC_TUNING_INFO_COUNT: NV_ENC_TUNING_INFO = 5;
pub type NV_ENC_TUNING_INFO = ::std::os::raw::c_int;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_INITIALIZE_PARAMS {
    pub version: u32,
    pub encodeGUID: GUID,
    pub presetGUID: GUID,
    pub encodeWidth: u32,
    pub encodeHeight: u32,
    pub darWidth: u32,
    pub darHeight: u32,
    pub frameRateNum: u32,
    pub frameRateDen: u32,
    pub enableEncodeAsync: u32,
    pub enablePTD: u32,
    pub bits: u32,
    pub privDataSize: u32,
    pub privData: *mut ::std::os::raw::c_void,
    pub encodeConfig: *mut NV_ENC_CONFIG,
    pub maxEncodeWidth: u32,
    pub maxEncodeHeight: u32,
    pub maxMEHintCountsPerBlock: [NVENC_EXTERNAL_ME_HINT_COUNTS_PER_BLOCKTYPE; 2usize],
    pub tuningInfo: NV_ENC_TUNING_INFO,
    pub bufferFormat: NV_ENC_BUFFER_FORMAT,
    pub reserved: [u32; 287usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 64usize],
}
impl Default for _NV_ENC_INITIALIZE_PARAMS {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_INITIALIZE_PARAMS = _NV_ENC_INITIALIZE_PARAMS;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_RECONFIGURE_PARAMS {
    pub version: u32,
    pub reInitEncodeParams: NV_ENC_INITIALIZE_PARAMS,
    pub bits: u32,
}
impl Default for _NV_ENC_RECONFIGURE_PARAMS {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_RECONFIGURE_PARAMS = _NV_ENC_RECONFIGURE_PARAMS;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_PRESET_CONFIG {
    pub version: u32,
    pub presetCfg: NV_ENC_CONFIG,
    pub reserved1: [u32; 255usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 64usize],
}
impl Default for _NV_ENC_PRESET_CONFIG {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_PRESET_CONFIG = _NV_ENC_PRESET_CONFIG;
pub type NV_ENC_PIC_PARAMS_H264 = __BindgenOpaqueArray8<[u8; 1536usize]>;
pub type NV_ENC_PIC_PARAMS_HEVC = __BindgenOpaqueArray8<[u8; 1536usize]>;
pub type NV_ENC_PIC_PARAMS_AV1 = __BindgenOpaqueArray8<[u8; 1552usize]>;
#[repr(C)]
#[derive(Copy, Clone)]
pub union _NV_ENC_CODEC_PIC_PARAMS {
    pub h264PicParams: NV_ENC_PIC_PARAMS_H264,
    pub hevcPicParams: NV_ENC_PIC_PARAMS_HEVC,
    pub av1PicParams: NV_ENC_PIC_PARAMS_AV1,
    pub reserved: [u32; 256usize],
}
impl Default for _NV_ENC_CODEC_PIC_PARAMS {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_CODEC_PIC_PARAMS = _NV_ENC_CODEC_PIC_PARAMS;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_PIC_PARAMS {
    pub version: u32,
    pub inputWidth: u32,
    pub inputHeight: u32,
    pub inputPitch: u32,
    pub encodePicFlags: u32,
    pub frameIdx: u32,
    pub inputTimeStamp: u64,
    pub inputDuration: u64,
    pub inputBuffer: NV_ENC_INPUT_PTR,
    pub outputBitstream: NV_ENC_OUTPUT_PTR,
    pub completionEvent: *mut ::std::os::raw::c_void,
    pub bufferFmt: NV_ENC_BUFFER_FORMAT,
    pub pictureStruct: NV_ENC_PIC_STRUCT,
    pub pictureType: NV_ENC_PIC_TYPE,
    pub codecPicParams: NV_ENC_CODEC_PIC_PARAMS,
    pub meHintCountsPerBlock: [NVENC_EXTERNAL_ME_HINT_COUNTS_PER_BLOCKTYPE; 2usize],
    pub meExternalHints: *mut NVENC_EXTERNAL_ME_HINT,
    pub reserved1: [u32; 6usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 2usize],
    pub qpDeltaMap: *mut i8,
    pub qpDeltaMapSize: u32,
    pub reservedBitFields: u32,
    pub meHintRefPicDist: [u16; 2usize],
    pub alphaBuffer: NV_ENC_INPUT_PTR,
    pub meExternalSbHints: *mut NVENC_EXTERNAL_ME_SB_HINT,
    pub meSbHintsCount: u32,
    pub reserved3: [u32; 285usize],
    pub reserved4: [*mut ::std::os::raw::c_void; 58usize],
}
impl Default for _NV_ENC_PIC_PARAMS {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_PIC_PARAMS = _NV_ENC_PIC_PARAMS;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_LOCK_BITSTREAM {
    pub version: u32,
    pub bits: u32,
    pub outputBitstream: *mut ::std::os::raw::c_void,
    pub sliceOffsets: *mut u32,
    pub frameIdx: u32,
    pub hwEncodeStatus: u32,
    pub numSlices: u32,
    pub bitstreamSizeInBytes: u32,
    pub outputTimeStamp: u64,
    pub outputDuration: u64,
    pub bitstreamBufferPtr: *mut ::std::os::raw::c_void,
    pub pictureType: NV_ENC_PIC_TYPE,
    pub pictureStruct: NV_ENC_PIC_STRUCT,
    pub frameAvgQP: u32,
    pub frameSatd: u32,
    pub ltrFrameIdx: u32,
    pub ltrFrameBitmap: u32,
    pub temporalId: u32,
    pub reserved: [u32; 12usize],
    pub intraMBCount: u32,
    pub interMBCount: u32,
    pub averageMVX: i32,
    pub averageMVY: i32,
    pub alphaLayerSizeInBytes: u32,
    pub reserved1: [u32; 218usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 64usize],
}
impl Default for _NV_ENC_LOCK_BITSTREAM {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_LOCK_BITSTREAM = _NV_ENC_LOCK_BITSTREAM;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_MAP_INPUT_RESOURCE {
    pub version: u32,
    pub subResourceIndex: u32,
    pub inputResource: *mut ::std::os::raw::c_void,
    pub registeredResource: NV_ENC_REGISTERED_PTR,
    pub mappedResource: NV_ENC_INPUT_PTR,
    pub mappedBufferFmt: NV_ENC_BUFFER_FORMAT,
    pub reserved1: [u32; 251usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 63usize],
}
impl Default for _NV_ENC_MAP_INPUT_RESOURCE {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_MAP_INPUT_RESOURCE = _NV_ENC_MAP_INPUT_RESOURCE;
pub type NV_ENC_FENCE_POINT_D3D12 = __BindgenOpaqueArray8<[u8; 64usize]>;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_REGISTER_RESOURCE {
    pub version: u32,
    pub resourceType: NV_ENC_INPUT_RESOURCE_TYPE,
    pub width: u32,
    pub height: u32,
    pub pitch: u32,
    pub subResourceIndex: u32,
    pub resourceToRegister: *mut ::std::os::raw::c_void,
    pub registeredResource: NV_ENC_REGISTERED_PTR,
    pub bufferFormat: NV_ENC_BUFFER_FORMAT,
    pub bufferUsage: NV_ENC_BUFFER_USAGE,
    pub pInputFencePoint: *mut NV_ENC_FENCE_POINT_D3D12,
    pub reserved1: [u32; 247usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 61usize],
}
impl Default for _NV_ENC_REGISTER_RESOURCE {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_REGISTER_RESOURCE = _NV_ENC_REGISTER_RESOURCE;
#[repr(C)]
#[derive(Copy, Clone)]
pub struct _NV_ENC_OPEN_ENCODE_SESSIONEX_PARAMS {
    pub version: u32,
    pub deviceType: NV_ENC_DEVICE_TYPE,
    pub device: *mut ::std::os::raw::c_void,
    pub reserved: *mut ::std::os::raw::c_void,
    pub apiVersion: u32,
    pub reserved1: [u32; 253usize],
    pub reserved2: [*mut ::std::os::raw::c_void; 64usize],
}
impl Default for _NV_ENC_OPEN_ENCODE_SESSIONEX_PARAMS {
    fn default() -> Self {
        let mut s = ::std::mem::MaybeUninit::<Self>::uninit();
        unsafe {
            ::std::ptr::write_bytes(s.as_mut_ptr(), 0, 1);
            s.assume_init()
        }
    }
}
pub type NV_ENC_OPEN_ENCODE_SESSION_EX_PARAMS = _NV_ENC_OPEN_ENCODE_SESSIONEX_PARAMS;
