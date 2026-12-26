// Do quadro capturado (RGB, ou ponto flutuante num monitor HDR) ao NV12 do
// encoder, em BT.709 de faixa limitada. Sem redução, lê cada pixel direto; com
// redução, dois passos (horizontal e vertical) de bicúbica alargada.

cbuffer Params : register(b0) {
    float2 origem;    // tamanho útil da textura de entrada, em pixels
    float2 destino;   // tamanho da saída deste passo
    float2 eixo;      // direção do filtro: (1,0) ou (0,1)
    float2 inicio;    // canto do pedaço usado (só na camada de baixo)
    float branco;     // HDR: quanto vale o branco do SDR em scRGB (0 = não é HDR)
    float3 reservado;
};

Texture2D<float4> entrada : register(t0);
Texture2D<float2> croma : register(t1);
SamplerState linear_ : register(s0);

float4 vs(uint id : SV_VertexID) : SV_Position {
    return float4(id == 1 ? 3.0 : -1.0, id == 2 ? -3.0 : 1.0, 0.0, 1.0);
}

float3 para_srgb(float3 c) {
    return c <= 0.0031308 ? c * 12.92 : 1.055 * pow(abs(c), 1.0 / 2.4) - 0.055;
}

// scRGB linear do monitor HDR → sRGB: o que é SDR quase não muda (o branco dele sai
// 249 de 255) e o que brilha mais que isso é comprimido no topo, sem estourar.
float3 sdr(float3 c) {
    if (branco <= 0.0) return c;
    c = max(c / branco, 0.0);
    float pico = max(c.r, max(c.g, c.b));
    const float joelho = 0.9;
    if (pico > joelho) {
        float x = (pico - joelho) / (1.0 - joelho);
        c *= (joelho + (1.0 - joelho) * (x / (1.0 + x))) / pico;
    }
    return para_srgb(saturate(c));
}

float3 ler(int2 p) {
    return sdr(entrada.Load(int3(clamp(p, int2(0, 0), int2(origem) - 1), 0)).rgb);
}

float catmull(float x) {
    x = abs(x);
    if (x < 1.0) return (1.5 * x - 2.5) * x * x + 1.0;
    if (x < 2.0) return ((-0.5 * x + 2.5) * x - 4.0) * x + 2.0;
    return 0.0;
}

// Um eixo da redução. O filtro alarga com a escala para não serrilhar.
float4 reduzir(float4 pos : SV_Position) : SV_Target {
    float2 escala = lerp(float2(1.0, 1.0), origem / destino, eixo);
    float passo = max(1.0, dot(escala, eixo));
    float2 centro = pos.xy * escala - 0.5;
    float c = dot(centro, eixo);
    int2 fixo = int2(pos.xy * (1.0 - eixo));
    int inicio = (int)ceil(c - 2.0 * passo);
    int fim = (int)floor(c + 2.0 * passo);
    float3 soma = 0.0;
    float peso = 0.0;
    [loop] for (int i = inicio; i <= fim; i++) {
        float w = catmull((i - c) / passo);
        soma += w * ler(fixo + int2(eixo) * i);
        peso += w;
    }
    return float4(saturate(soma / peso), 1.0);
}

float luma(float3 c) { return dot(c, float3(0.2126, 0.7152, 0.0722)); }

float ps_luma(float4 pos : SV_Position) : SV_Target {
    return (16.0 + 219.0 * luma(ler(int2(pos.xy)))) / 255.0;
}

// O croma do H.264/H.265 fica na coluna par: média 1-2-1 na horizontal.
float2 ps_croma(float4 pos : SV_Position) : SV_Target {
    int2 p = int2(pos.xy) * 2;
    float3 c = 0.0;
    [unroll] for (int y = 0; y < 2; y++) {
        c += ler(p + int2(-1, y)) + 2.0 * ler(p + int2(0, y)) + ler(p + int2(1, y));
    }
    c /= 8.0;
    float l = luma(c);
    return (128.0 + 224.0 * float2((c.b - l) / 1.8556, (c.r - l) / 1.5748)) / 255.0;
}

// Camada de baixo: a partir do NV12 já pronto, com a mesma redução por área
// (4 amostras bilineares por pixel cobrem até 4 vezes menos).
void no_pedaco(float2 pos, out float2 uv, out float2 d) {
    float2 total;
    entrada.GetDimensions(total.x, total.y);
    uv = (inicio + pos / destino * origem) / total;
    d = 0.25 / destino * origem / total;
}
float ps_nv12_luma(float4 pos : SV_Position) : SV_Target {
    float2 uv, d;
    no_pedaco(pos.xy, uv, d);
    return 0.25 * (entrada.Sample(linear_, uv + float2(-d.x, -d.y)).r + entrada.Sample(linear_, uv + float2(d.x, -d.y)).r +
                   entrada.Sample(linear_, uv + float2(-d.x, d.y)).r + entrada.Sample(linear_, uv + float2(d.x, d.y)).r);
}
float2 ps_nv12_croma(float4 pos : SV_Position) : SV_Target {
    float2 uv, d;
    no_pedaco(pos.xy, uv, d);
    return 0.25 * (croma.Sample(linear_, uv + float2(-d.x, -d.y)) + croma.Sample(linear_, uv + float2(d.x, -d.y)) +
                   croma.Sample(linear_, uv + float2(-d.x, d.y)) + croma.Sample(linear_, uv + float2(d.x, d.y)));
}

// Prévia: RGB reduzido com 4 amostras bilineares.
float4 ps_previa(float4 pos : SV_Position) : SV_Target {
    float2 total;
    entrada.GetDimensions(total.x, total.y);
    float2 uv = pos.xy / destino * origem / total, d = 0.25 / destino * origem / total;
    float3 c = sdr(entrada.Sample(linear_, uv + float2(-d.x, -d.y)).rgb) + sdr(entrada.Sample(linear_, uv + float2(d.x, -d.y)).rgb) +
               sdr(entrada.Sample(linear_, uv + float2(-d.x, d.y)).rgb) + sdr(entrada.Sample(linear_, uv + float2(d.x, d.y)).rgb);
    return float4(0.25 * c, 1.0);
}
