//! A fonte escolhida: acha o monitor ou confere a janela, e diz como ler as cores.

use std::time::Duration;

use windows::core::{Interface, BOOL};
use windows::Win32::Foundation::{HWND, LPARAM, RECT};
use windows::Win32::Graphics::Dxgi::Common::DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020;
use windows::Win32::Graphics::Dxgi::IDXGIOutput6;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::UI::WindowsAndMessaging::{
    GetWindowPlacement, GetWindowThreadProcessId, IsIconic, IsWindow, WINDOWPLACEMENT, WPF_RESTORETOMAXIMIZED,
};

use super::gpu::adapters;
use crate::protocol::{Bounds, Source};

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Target {
    Window(HWND),
    Monitor(HMONITOR),
}
unsafe impl Send for Target {}

fn monitors() -> Vec<(HMONITOR, RECT)> {
    unsafe extern "system" fn add(monitor: HMONITOR, _: HDC, rect: *mut RECT, list: LPARAM) -> BOOL {
        (*(list.0 as *mut Vec<(HMONITOR, RECT)>)).push((monitor, *rect));
        true.into()
    }
    let mut list: Vec<(HMONITOR, RECT)> = Vec::new();
    let _ = unsafe { EnumDisplayMonitors(None, None, Some(add), LPARAM(&raw mut list as isize)) };
    list
}

/// O monitor com a maior parte do retângulo. Igualdade não serve: com escala fracionada
/// (1440p a 150%) o Electron devolve um pixel a mais.
fn by_bounds(bounds: &Bounds) -> Option<HMONITOR> {
    let (left, top) = (bounds.x, bounds.y);
    let rect = RECT { left, top, right: left + bounds.width, bottom: top + bounds.height };
    Some(unsafe { MonitorFromRect(&rect, MONITOR_DEFAULTTONULL) }).filter(|monitor| !monitor.is_invalid())
}

/// O monitor na posição do Chromium (`screen:<n>:0`): a ordem dos adaptadores
/// de vídeo do Windows (`EnumDisplayDevices`), contando também os desligados.
fn by_index(index: u32, monitors: &[(HMONITOR, RECT)]) -> Option<HMONITOR> {
    let mut device = DISPLAY_DEVICEW { cb: size_of::<DISPLAY_DEVICEW>() as u32, ..Default::default() };
    let names = (0..).map_while(|i| {
        let found = unsafe { EnumDisplayDevicesW(None, i, &mut device, 0) }.as_bool();
        found.then_some((device.StateFlags.contains(DISPLAY_DEVICE_ACTIVE), device.DeviceName))
    });
    let wanted = active_at(index, names)?;
    monitors.iter().map(|m| m.0).find(|&monitor| device_name(monitor) == Some(wanted))
}

fn active_at<T>(index: u32, mut devices: impl Iterator<Item = (bool, T)>) -> Option<T> {
    devices.nth(index as usize).filter(|(active, _)| *active).map(|(_, device)| device)
}

pub fn device_name(monitor: HMONITOR) -> Option<[u16; 32]> {
    let mut info = MONITORINFOEXW::default();
    info.monitorInfo.cbSize = size_of::<MONITORINFOEXW>() as u32;
    unsafe { GetMonitorInfoW(monitor, (&raw mut info).cast()) }.as_bool().then_some(info.szDevice)
}

/// O monitor sem a barra de tarefas.
fn work_area(monitor: HMONITOR) -> Option<RECT> {
    let mut info = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
    unsafe { GetMonitorInfoW(monitor, &mut info) }.as_bool().then_some(info.rcWork)
}

impl Target {
    pub fn find(source: &Source) -> Result<Self, String> {
        match *source {
            Source::Window { hwnd } => {
                let window = HWND(hwnd as *mut _);
                if unsafe { IsWindow(Some(window)) }.as_bool() {
                    Ok(Self::Window(window))
                } else {
                    Err("a janela não existe mais".into())
                }
            }
            Source::Screen { index, bounds } => {
                let monitors = monitors();
                bounds
                    .and_then(|bounds| by_bounds(&bounds))
                    .or_else(|| by_index(index, &monitors))
                    .map(Self::Monitor)
                    .ok_or_else(|| format!("monitor {index} não encontrado"))
            }
        }
    }

    pub fn monitor(&self) -> HMONITOR {
        match *self {
            Self::Window(window) => unsafe { MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST) },
            Self::Monitor(monitor) => monitor,
        }
    }

    /// O dono da janela, para o som dela.
    pub fn process(&self) -> Option<u32> {
        let Self::Window(window) = *self else { return None };
        let mut pid = 0;
        unsafe { GetWindowThreadProcessId(window, Some(&mut pid)) };
        (pid != 0).then_some(pid)
    }

    pub fn minimized(&self) -> bool {
        matches!(*self, Self::Window(window) if unsafe { IsIconic(window) }.as_bool())
    }

    /// O tamanho que a janela minimizada terá ao voltar: enquanto isso, ela diz ter uns
    /// 160x28, e a live começaria achatada. `None` = não está minimizada.
    pub fn restored_size(&self) -> Option<(i32, i32)> {
        let Self::Window(window) = *self else { return None };
        if !self.minimized() {
            return None;
        }
        let mut placement = WINDOWPLACEMENT { length: size_of::<WINDOWPLACEMENT>() as u32, ..Default::default() };
        unsafe { GetWindowPlacement(window, &mut placement) }.ok()?;
        let maximized = placement.flags.contains(WPF_RESTORETOMAXIMIZED);
        let rect = if maximized { work_area(self.monitor())? } else { placement.rcNormalPosition };
        let size = (rect.right - rect.left, rect.bottom - rect.top);
        (size.0 > 0 && size.1 > 0).then_some(size)
    }

    /// A janela fechou ou o monitor foi desligado. (O aviso do próprio Windows, o
    /// `Closed` da captura, só chega a threads que tratam mensagens de janela.)
    pub fn gone(&self) -> bool {
        match *self {
            Self::Window(window) => !unsafe { IsWindow(Some(window)) }.as_bool(),
            Self::Monitor(monitor) => device_name(monitor).is_none(),
        }
    }

    /// Por quanto tempo sumida ela ainda pode voltar: trocar o modo de vídeo apaga o
    /// monitor por um instante.
    pub fn grace(&self) -> Duration {
        match self {
            Self::Window(_) => Duration::ZERO,
            Self::Monitor(_) => Duration::from_secs(2),
        }
    }
}

/// Monitor em HDR? Então quanto vale o branco do SDR nele, em scRGB (1,0 = 80 nits).
pub fn hdr_white(monitor: HMONITOR) -> Option<f32> {
    // Em qualquer placa: a do encoder pode não ser a do monitor.
    let output = adapters(None).iter().find_map(|adapter| adapter.output(monitor))?;
    let desc = unsafe { output.cast::<IDXGIOutput6>().ok()?.GetDesc1().ok()? };
    (desc.ColorSpace == DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020)
        .then(|| sdr_white(&desc.DeviceName).unwrap_or(DEFAULT_SDR_WHITE))
}

/// 200 nits: o padrão do Windows quando não dá para ler o controle de brilho do SDR.
pub const DEFAULT_SDR_WHITE: f32 = 2.5;

fn sdr_white(device: &[u16; 32]) -> Option<f32> {
    use windows::Win32::Devices::Display::*;
    let (mut paths, mut modes) = (0, 0);
    unsafe {
        GetDisplayConfigBufferSizes(QDC_ONLY_ACTIVE_PATHS, &mut paths, &mut modes).ok().ok()?;
        let mut path = vec![DISPLAYCONFIG_PATH_INFO::default(); paths as usize];
        let mut mode = vec![DISPLAYCONFIG_MODE_INFO::default(); modes as usize];
        let (path_ptr, mode_ptr) = (path.as_mut_ptr(), mode.as_mut_ptr());
        QueryDisplayConfig(QDC_ONLY_ACTIVE_PATHS, &mut paths, path_ptr, &mut modes, mode_ptr, None).ok().ok()?;
        path.truncate(paths as usize);
        let found = path.iter().find(|path| {
            let mut name = DISPLAYCONFIG_SOURCE_DEVICE_NAME::default();
            name.header.r#type = DISPLAYCONFIG_DEVICE_INFO_GET_SOURCE_NAME;
            name.header.size = size_of_val(&name) as u32;
            name.header.adapterId = path.sourceInfo.adapterId;
            name.header.id = path.sourceInfo.id;
            DisplayConfigGetDeviceInfo(&mut name.header) == 0 && name.viewGdiDeviceName == *device
        })?;
        let mut white = DISPLAYCONFIG_SDR_WHITE_LEVEL::default();
        white.header.r#type = DISPLAYCONFIG_DEVICE_INFO_GET_SDR_WHITE_LEVEL;
        white.header.size = size_of_val(&white) as u32;
        white.header.adapterId = found.targetInfo.adapterId;
        white.header.id = found.targetInfo.id;
        (DisplayConfigGetDeviceInfo(&mut white.header) == 0).then_some(white.SDRWhiteLevel as f32 / 1000.0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn acha_o_monitor_pelo_retangulo_e_pela_ordem() {
        let all = monitors();
        let Some((monitor, rect)) = all.first().copied() else { return };
        let bounds = Bounds {
            x: rect.left,
            y: rect.top,
            width: rect.right - rect.left,
            height: rect.bottom - rect.top,
        };
        // Regressão: com o pixel a mais do Electron valia a ordem, que podia ser de outro monitor.
        for extra in 0..=2 {
            let bounds = Bounds { width: bounds.width + extra, height: bounds.height + extra, ..bounds };
            let found = Target::find(&Source::Screen { index: 99, bounds: Some(bounds) });
            assert_eq!(found, Ok(Target::Monitor(monitor)));
        }
        assert!((0..16).any(|index| Target::find(&Source::Screen { index, bounds: None }).is_ok()));
        assert!(Target::find(&Source::Screen { index: 99, bounds: None }).is_err());
    }

    #[test]
    fn a_ordem_conta_as_saidas_desligadas() {
        let devices = || [(false, 'a'), (true, 'b'), (true, 'c')].into_iter();
        assert_eq!(active_at(1, devices()), Some('b'));
        assert_eq!(active_at(0, devices()), None);
        assert_eq!(active_at(3, devices()), None);
    }

    #[test]
    fn fonte_que_sumiu_e_percebida() {
        assert!(Target::Window(HWND(0x7fff_fff0 as *mut _)).gone());
        assert!(Target::Monitor(HMONITOR(0x7fff_fff0 as *mut _)).gone());
        if let Some((monitor, _)) = monitors().first() {
            assert!(!Target::Monitor(*monitor).gone());
        }
    }

    #[test]
    fn janela_que_nao_existe_e_recusada() {
        assert!(Target::find(&Source::Window { hwnd: 0x7fff_fff0 }).is_err());
    }
}
