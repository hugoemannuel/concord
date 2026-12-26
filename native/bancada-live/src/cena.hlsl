// Cena de teste da bancada: depende só do número do quadro, então o mesmo
// quadro pode ser desenhado de novo depois, como referência do VMAF.
// O código de barras fica no canto de cima à esquerda: 3 linhas de 32 blocos
// (contador, relógio em décimos de ms, contador invertido para conferência).

cbuffer Quadro : register(b0) {
    uint contador;
    uint relogio;
    uint modo;    // 0 = jogo, 1 = texto rolando, 2 = parado
    uint carga;   // voltas extras de conta por pixel (simula jogo pesado)
    float2 tamanho;
    float2 folga;
};

float4 vs(uint id : SV_VertexID) : SV_Position {
    float2 uv = float2((id << 1) & 2, id & 2);
    return float4(uv * float2(2, -2) + float2(-1, 1), 0, 1);
}

float hash(float2 p) {
    float3 q = frac(float3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return frac((q.x + q.y) * q.z);
}

float ruido(float2 p) {
    float2 i = floor(p), f = frac(p);
    f = f * f * (3 - 2 * f);
    return lerp(lerp(hash(i), hash(i + float2(1, 0)), f.x),
                lerp(hash(i + float2(0, 1)), hash(i + float2(1, 1)), f.x), f.y);
}

float nuvem(float2 p) {
    float soma = 0, peso = 0.5;
    [unroll] for (int i = 0; i < 5; i++) {
        soma += peso * ruido(p);
        p = p * 2.03 + 17.1;
        peso *= 0.5;
    }
    return soma;
}

// Terreno texturizado andando rápido, com objetos de borda dura: perto de um
// jogo em primeira pessoa (movimento global + detalhe fino + recortes).
float3 jogo(float2 px, float t) {
    float2 uv = px / tamanho.y;
    float giro = sin(t * 0.7) * 0.6;
    float2 camera = float2(t * 0.55 + giro, sin(t * 0.9) * 0.12);
    float horizonte = 0.42 + sin(t * 1.3) * 0.03;
    float3 cor;
    if (uv.y > horizonte) {
        float z = 0.16 / (uv.y - horizonte + 0.012);
        float2 chao = float2((uv.x - 0.89) * z * 2.0 + camera.x * 3.0, z + t * 2.2);
        float n = nuvem(chao * 6.0);
        float fino = ruido(chao * 90.0);
        cor = lerp(float3(0.16, 0.24, 0.09), float3(0.52, 0.42, 0.27), n) * (0.72 + 0.5 * fino);
        float2 grade = abs(frac(chao * 1.5) - 0.5);
        cor = lerp(cor, float3(0.75, 0.75, 0.7), step(0.485, max(grade.x, grade.y)) * 0.6);
        cor = lerp(cor, float3(0.62, 0.7, 0.8), saturate(z / 9.0));
    } else {
        float n = nuvem(float2(uv.x + camera.x * 0.4, uv.y) * 4.0);
        cor = lerp(float3(0.28, 0.48, 0.82), float3(0.93, 0.94, 0.96), smoothstep(0.35, 0.75, n));
    }
    [unroll] for (int i = 0; i < 9; i++) {
        float2 c = float2(frac(hash(float2(i, 3)) + t * (0.12 + 0.1 * hash(float2(i, 9)))) * 1.9 - 0.06,
                          0.25 + 0.6 * hash(float2(i, 5)) + 0.05 * sin(t * 3 + i));
        float2 d = abs(uv - c) - float2(0.03 + 0.03 * hash(float2(i, 1)), 0.05 + 0.05 * hash(float2(i, 2)));
        if (max(d.x, d.y) < 0) {
            float listra = step(0.5, frac((uv.x - c.x + uv.y - c.y) * 55.0));
            cor = lerp(float3(hash(float2(i, 6)), hash(float2(i, 7)), hash(float2(i, 8))), float3(0.96, 0.96, 0.96), listra * 0.7);
        }
    }
    return cor;
}

// Letras de mentira (3×5 blocos) rolando como uma página de código.
float3 texto(float2 px, float t, float escala) {
    float2 p = px / escala;
    p.y += floor(t * 90.0);
    float2 cel = floor(p / float2(9, 18));
    float2 dentro = p - cel * float2(9, 18);
    float linha = 20 + 90 * hash(float2(cel.y, 1.7));
    float3 fundo = float3(0.11, 0.12, 0.14);
    if (cel.x > linha || hash(cel + 0.31) < 0.16 || dentro.x >= 6 || dentro.y < 3 || dentro.y >= 13) return fundo;
    float2 bloco = floor((dentro - float2(0, 3)) / 2);
    float aceso = step(0.45, hash(cel * 7.3 + bloco * 1.9));
    float3 tinta = lerp(float3(0.85, 0.87, 0.9), float3(0.45, 0.75, 0.98), step(0.6, hash(float2(cel.y, floor(cel.x / 7)))));
    return lerp(fundo, tinta, aceso);
}

bool bit(uint valor, uint indice) { return ((valor >> (31 - indice)) & 1) != 0; }

float4 ps(float4 pos : SV_Position) : SV_Target {
    float2 px = pos.xy;
    float t = (modo == 2 ? 0 : contador) / 60.0;
    // Blocos de 1/90 da altura: 24 px em 4K, 8 px em 720p.
    float lado = tamanho.y / 90.0;
    float2 bloco = floor(px / lado);
    if (bloco.x < 34 && bloco.y < 5) {
        if (bloco.x < 1 || bloco.x > 32 || bloco.y < 1 || bloco.y > 3) return float4(0.5, 0.5, 0.5, 1);
        uint valor = bloco.y < 2 ? contador : (bloco.y < 3 ? relogio : ~contador);
        return bit(valor, (uint)bloco.x - 1) ? float4(1, 1, 1, 1) : float4(0, 0, 0, 1);
    }
    float3 cor = modo == 1 ? texto(px, t, tamanho.y / 1080.0) : jogo(px, t);
    float peso = 0;
    [loop] for (uint i = 0; i < carga; i++) peso += ruido(px * 0.01 + i + peso);
    return float4(saturate(cor + peso * 1e-7), 1);
}
