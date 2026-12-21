package serverprofile

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

// Cor livre e degradê próprio do banner (#787, ADR 0099): de 1 a MaxBannerColors
// cores #rrggbb e o ângulo do degradê. O app monta o CSS; daqui só sai dado validado.
const (
	MaxBannerColors = 4
	MaxBannerAngle  = 359
)

// Cor do meio de cada degradê da paleta (o "sky" de features/serverprofile/lib/serverArt.ts).
// Serve para achar a reserva que as versões antigas do app mostram.
var neutralPresets = []presetColor{
	{"", 0x3a, 0x3f, 0x5c}, {"noite", 0x19, 0x1c, 0x28}, {"cinza", 0x55, 0x56, 0x5d},
}

var colorfulPresets = []presetColor{
	{"rosa", 0xe6, 0x46, 0x7e}, {"vermelho", 0xdc, 0x3a, 0x32}, {"laranja", 0xea, 0x7f, 0x24},
	{"amarelo", 0xe8, 0xbd, 0x2a}, {"verde", 0x4d, 0x8f, 0x2e}, {"turquesa", 0x2c, 0xbf, 0xae},
	{"azul", 0x1f, 0x97, 0xe6}, {"roxo", 0x7c, 0x4d, 0xbd},
}

type presetColor struct {
	id      string
	r, g, b float64
}

// Abaixo disto de saturação (ou perto do preto e do branco) a cor é "neutra".
const (
	neutralSaturation = 0.25
	neutralDark       = 0.12
	neutralLight      = 0.92
)

func parseHex(color string) (r, g, b float64) {
	n, _ := strconv.ParseUint(color[1:], 16, 32)
	return float64(n >> 16 & 255), float64(n >> 8 & 255), float64(n & 255)
}

// hsl de uma cor #rrggbb já validada: matiz em graus, saturação e luminosidade 0–1.
func hsl(r, g, b float64) (h, s, l float64) {
	r, g, b = r/255, g/255, b/255
	hi, lo := math.Max(r, math.Max(g, b)), math.Min(r, math.Min(g, b))
	l = (hi + lo) / 2
	d := hi - lo
	if d == 0 {
		return 0, 0, l
	}
	s = d / (1 - math.Abs(2*l-1))
	switch hi {
	case r:
		h = math.Mod((g-b)/d, 6)
	case g:
		h = (b-r)/d + 2
	default:
		h = (r-g)/d + 4
	}
	return math.Mod(h*60+360, 360), s, l
}

func hueDistance(a, b float64) float64 {
	d := math.Abs(a - b)
	return math.Min(d, 360-d)
}

// nearestBy devolve o id do preset com a menor distância.
func nearestBy(presets []presetColor, distance func(presetColor) float64) string {
	best, bestD := presets[0].id, math.Inf(1)
	for _, p := range presets {
		if d := distance(p); d < bestD {
			best, bestD = p.id, d
		}
	}
	return best
}

// nearestPreset: o degradê da paleta mais parecido com a cor (#rrggbb válida).
// Cor neutra vai para o neutro mais próximo; colorida, para o matiz mais próximo.
func nearestPreset(color string) string {
	r, g, b := parseHex(color)
	h, s, l := hsl(r, g, b)
	if s < neutralSaturation || l < neutralDark || l > neutralLight {
		return nearestBy(neutralPresets, func(p presetColor) float64 {
			return (p.r-r)*(p.r-r) + (p.g-g)*(p.g-g) + (p.b-b)*(p.b-b)
		})
	}
	return nearestBy(colorfulPresets, func(p presetColor) float64 {
		ph, _, _ := hsl(p.r, p.g, p.b)
		return hueDistance(h, ph)
	})
}

// cleanColors: 1 a MaxBannerColors cores #rrggbb, em minúsculas.
func cleanColors(colors []string) ([]string, error) {
	if len(colors) > MaxBannerColors {
		return nil, invalid("cores demais no banner")
	}
	out := make([]string, 0, len(colors))
	for _, c := range colors {
		c = strings.ToLower(c)
		if !colorPattern.MatchString(c) {
			return nil, invalid("cor do banner inválida")
		}
		out = append(out, c)
	}
	return out, nil
}

// cleanBanner: o banner da paleta ou da imagem (cleanArt) e, se veio, a cor livre.
// Com cor, o degradê da paleta vira a reserva mais parecida (as versões antigas
// do app só conhecem a paleta). Uma cor só não tem ângulo.
func cleanBanner(art Art) (Art, error) {
	if len(art.Colors) == 0 {
		art.Colors, art.Angle = nil, 0
		return cleanArt(art)
	}
	colors, err := cleanColors(art.Colors)
	if err != nil {
		return art, err
	}
	if art.Angle < 0 || art.Angle > MaxBannerAngle {
		return art, invalid("ângulo do banner inválido")
	}
	art.Colors, art.Preset = colors, nearestPreset(colors[0])
	if len(colors) == 1 {
		art.Angle = 0
	}
	return cleanArt(art)
}

// cleanStrip: a faixa continua só com a paleta e a imagem.
func cleanStrip(art Art) (Art, error) {
	if len(art.Colors) > 0 {
		return art, invalid("a faixa não aceita cor livre")
	}
	art.Angle, art.Animated = 0, false
	return cleanArt(art)
}

// fillLabel: as cores e, no degradê, o ângulo ("#aa…, #bb… · 90°").
func fillLabel(a Art) string {
	label := strings.Join(a.Colors, ", ")
	if len(a.Colors) > 1 {
		label += fmt.Sprintf(" · %d°", a.Angle)
	}
	return label
}
