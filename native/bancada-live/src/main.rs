//! Bancada da live (só desenvolvimento, ver scripts/bancada-live).
//!
//!   bancada-live janela <largura> <altura> <fps> <jogo|texto|parado> [carga] [segundos]
//!       janela sem borda no tamanho pedido (pode passar do monitor), com o
//!       contador e o relógio desenhados em cada quadro; imprime o HWND.
//!   bancada-live mexer <hwnd> <tamanho|minimizar|restaurar|fechar> [largura] [altura]
//!   bancada-live quadros <largura> <altura> <jogo|texto|parado> <n,n,n...>
//!       os mesmos quadros, em BGRA cru no stdout (a referência do VMAF).

#[cfg(windows)]
mod cena;
#[cfg(windows)]
mod janela;

#[cfg(windows)]
fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if let Err(erro) = rodar(&args) {
        eprintln!("bancada-live: {erro}");
        std::process::exit(1);
    }
}

#[cfg(not(windows))]
fn main() {
    eprintln!("a bancada da live só roda no Windows");
    std::process::exit(1);
}

#[cfg(windows)]
fn rodar(args: &[String]) -> Result<(), String> {
    let texto = |i: usize| args.get(i).map(String::as_str).ok_or("faltou argumento (veja main.rs)");
    let numero = |i: usize| texto(i)?.parse::<u32>().map_err(|e| format!("argumento {i}: {e}"));
    let opcional = |i: usize| args.get(i).and_then(|v| v.parse::<u32>().ok()).unwrap_or(0);
    let falha = |e: windows::core::Error| e.to_string();
    match texto(0)? {
        "janela" => janela::abrir(janela::Pedido {
            largura: numero(1)?,
            altura: numero(2)?,
            fps: numero(3)?,
            modo: cena::modo(texto(4)?)?,
            carga: opcional(5),
            segundos: opcional(6),
        })
        .map_err(falha),
        "mexer" => {
            let hwnd = texto(1)?.parse::<usize>().map_err(|e| e.to_string())?;
            janela::mexer(hwnd, texto(2)?, opcional(3), opcional(4))
        }
        "quadros" => {
            let indices = texto(4)?
                .split(',')
                .map(|n| n.parse::<u32>().map_err(|e| e.to_string()))
                .collect::<Result<Vec<_>, _>>()?;
            cena::despejar(numero(1)?, numero(2)?, cena::modo(texto(3)?)?, &indices).map_err(falha)
        }
        outro => Err(format!("comando desconhecido: {outro}")),
    }
}
