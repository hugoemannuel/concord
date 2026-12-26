//! Janela sem borda, no tamanho pedido mesmo que passe do monitor (é assim que
//! se mede 4K numa tela 1440p), num ritmo fixo de quadros.

use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use windows::core::{w, Interface, Result};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::Graphics::Direct3D11::{ID3D11RenderTargetView, ID3D11Texture2D};
use windows::Win32::Graphics::Dxgi::Common::{DXGI_ALPHA_MODE_IGNORE, DXGI_FORMAT_B8G8R8A8_UNORM, DXGI_SAMPLE_DESC};
use windows::Win32::Graphics::Dxgi::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::{
    CreateWaitableTimerExW, SetWaitableTimer, WaitForSingleObject, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION, INFINITE,
    TIMER_ALL_ACCESS,
};
use windows::Win32::UI::HiDpi::{SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2};
use windows::Win32::UI::WindowsAndMessaging::*;

use crate::cena::{Cena, Quadro};

pub struct Pedido {
    pub largura: u32,
    pub altura: u32,
    /// 0 = parada: só desenha ao abrir e ao mudar de tamanho.
    pub fps: u32,
    pub modo: u32,
    pub carga: u32,
    /// 0 = até fecharem.
    pub segundos: u32,
}

extern "system" fn procedimento(hwnd: HWND, msg: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match msg {
        // Sem isto o Windows corta a janela no tamanho da área de trabalho.
        WM_GETMINMAXINFO => {
            let info = unsafe { &mut *(l.0 as *mut MINMAXINFO) };
            info.ptMaxTrackSize.x = 16384;
            info.ptMaxTrackSize.y = 16384;
            LRESULT(0)
        }
        WM_DESTROY => {
            unsafe { PostQuitMessage(0) };
            LRESULT(0)
        }
        _ => unsafe { DefWindowProcW(hwnd, msg, w, l) },
    }
}

fn criar(pedido: &Pedido) -> Result<HWND> {
    unsafe {
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        let instancia = GetModuleHandleW(None)?;
        let classe = WNDCLASSW {
            lpfnWndProc: Some(procedimento),
            hInstance: instancia.into(),
            lpszClassName: w!("BancadaLive"),
            hCursor: LoadCursorW(None, IDC_ARROW)?,
            ..Default::default()
        };
        RegisterClassW(&classe);
        let (largura, altura) = (pedido.largura as i32, pedido.altura as i32);
        CreateWindowExW(
            WS_EX_NOACTIVATE | WS_EX_APPWINDOW,
            w!("BancadaLive"),
            w!("Bancada da live"),
            WS_POPUP | WS_VISIBLE,
            0,
            0,
            largura,
            altura,
            None,
            None,
            Some(instancia.into()),
            None,
        )
    }
}

/// A janela mudou de tamanho: a cadeia acompanha (a vista velha já foi solta).
fn vista(cena: &Cena, cadeia: &IDXGISwapChain1) -> Result<ID3D11RenderTargetView> {
    unsafe {
        // No D3D11 o buffer 0 é sempre o próximo a apresentar: uma vista basta.
        let fundo: ID3D11Texture2D = cadeia.GetBuffer(0)?;
        let mut vista = None;
        cena.device.CreateRenderTargetView(&fundo, None, Some(&mut vista))?;
        Ok(vista.expect("vista"))
    }
}

fn tamanho(hwnd: HWND) -> (u32, u32) {
    let mut area = Default::default();
    let _ = unsafe { GetClientRect(hwnd, &mut area) };
    (area.right.max(0) as u32, area.bottom.max(0) as u32)
}

/// Mexe na janela de outro processo da bancada (roteiro.mjs).
pub fn mexer(hwnd: usize, acao: &str, largura: u32, altura: u32) -> std::result::Result<(), String> {
    let hwnd = HWND(hwnd as *mut _);
    unsafe {
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        match acao {
            "tamanho" => {
                let flags = SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE;
                SetWindowPos(hwnd, None, 0, 0, largura as i32, altura as i32, flags).map_err(|e| e.to_string())
            }
            "minimizar" => {
                let _ = ShowWindow(hwnd, SW_SHOWMINNOACTIVE);
                Ok(())
            }
            "restaurar" => {
                let _ = ShowWindow(hwnd, SW_SHOWNOACTIVATE);
                Ok(())
            }
            "fechar" => PostMessageW(Some(hwnd), WM_CLOSE, WPARAM(0), LPARAM(0)).map_err(|e| e.to_string()),
            outra => Err(format!("ação desconhecida: {outra}")),
        }
    }
}

fn cadeia(cena: &Cena, hwnd: HWND, pedido: &Pedido) -> Result<IDXGISwapChain1> {
    unsafe {
        let dxgi: IDXGIDevice = cena.device.cast()?;
        let fabrica: IDXGIFactory2 = dxgi.GetAdapter()?.GetParent()?;
        let desc = DXGI_SWAP_CHAIN_DESC1 {
            Width: pedido.largura,
            Height: pedido.altura,
            Format: DXGI_FORMAT_B8G8R8A8_UNORM,
            SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
            BufferUsage: DXGI_USAGE_RENDER_TARGET_OUTPUT,
            BufferCount: 2,
            SwapEffect: DXGI_SWAP_EFFECT_FLIP_DISCARD,
            AlphaMode: DXGI_ALPHA_MODE_IGNORE,
            ..Default::default()
        };
        fabrica.CreateSwapChainForHwnd(&cena.device, hwnd, &desc, None, None)
    }
}

/// Décimos de milissegundo do relógio do sistema (o espectador lê o mesmo).
fn relogio() -> u32 {
    let agora = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default();
    (agora.as_micros() / 100) as u32
}

/// Como o jogo está rodando, uma linha por segundo no stdout: o fps médio e o do 1% pior dos quadros.
struct Ritmo {
    ultimo: Instant,
    quadros: Vec<Duration>,
}

impl Ritmo {
    fn quadro(&mut self) {
        self.quadros.push(self.ultimo.elapsed());
        self.ultimo = Instant::now();
        let total: Duration = self.quadros.iter().sum();
        if total < Duration::from_secs(1) {
            return;
        }
        self.quadros.sort();
        let pior = self.quadros[self.quadros.len() * 99 / 100];
        println!("fps={:.1} pior={:.1}", self.quadros.len() as f64 / total.as_secs_f64(), 1.0 / pior.as_secs_f64());
        self.quadros.clear();
    }
}

fn bombear() -> bool {
    let mut msg = MSG::default();
    unsafe {
        while PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE).as_bool() {
            if msg.message == WM_QUIT {
                return false;
            }
            let _ = TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    }
    true
}

pub fn abrir(mut pedido: Pedido) -> Result<()> {
    let hwnd = criar(&pedido)?;
    let cena = Cena::nova()?;
    let cadeia = cadeia(&cena, hwnd, &pedido)?;
    let mut alvo_da_cena = Some(vista(&cena, &cadeia)?);
    println!("{}", hwnd.0 as usize);
    let timer = unsafe {
        CreateWaitableTimerExW(None, None, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION, TIMER_ALL_ACCESS.0)?
    };
    let inicio = Instant::now();
    let fim = (pedido.segundos > 0).then(|| Duration::from_secs(u64::from(pedido.segundos)));
    let parada = pedido.fps == 0;
    let passo = Duration::from_secs_f64(1.0 / f64::from(if parada { 30 } else { pedido.fps }));
    let (mut contador, mut atrasados) = (0u32, 0u32);
    let mut ritmo = Ritmo { ultimo: inicio, quadros: Vec::new() };
    while bombear() && fim.is_none_or(|fim| inicio.elapsed() < fim) {
        let alvo = passo * contador;
        match alvo.checked_sub(inicio.elapsed()) {
            Some(falta) => unsafe {
                let espera = -((falta.as_nanos() / 100) as i64);
                SetWaitableTimer(timer, &espera, 0, None, None, false)?;
                WaitForSingleObject(timer, INFINITE);
            },
            None => atrasados += u32::from(inicio.elapsed() - alvo > passo),
        }
        let agora = tamanho(hwnd);
        // Minimizada, a área é zero: segue no tamanho de antes.
        let mudou = agora != (pedido.largura, pedido.altura) && agora.0 > 0 && agora.1 > 0;
        if parada && contador > 0 && !mudou {
            contador += 1;
            continue;
        }
        if mudou {
            (pedido.largura, pedido.altura) = agora;
            drop(alvo_da_cena.take());
            unsafe { cadeia.ResizeBuffers(0, agora.0, agora.1, Default::default(), Default::default())? };
            alvo_da_cena = Some(vista(&cena, &cadeia)?);
        }
        let quadro = Quadro {
            contador,
            relogio: relogio(),
            modo: pedido.modo,
            carga: pedido.carga,
            tamanho: [pedido.largura as f32, pedido.altura as f32],
            folga: [0.0; 2],
        };
        cena.desenhar(alvo_da_cena.as_ref().expect("vista"), &quadro);
        unsafe { cadeia.Present(0, DXGI_PRESENT(0)).ok()? };
        ritmo.quadro();
        contador += 1;
    }
    eprintln!("quadros={contador} atrasados={atrasados}");
    Ok(())
}
