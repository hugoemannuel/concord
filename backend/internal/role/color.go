package role

// Estilo da cor do cargo (ADR 0112): lisa, degradê de duas cores ou o
// holográfico (preset). Color é sempre a primeira cor, a que o app antigo mostra.

const (
	StyleSolid       = "solid"
	StyleGradient    = "gradient"
	StyleHolographic = "holographic"
)

// HolographicColors são as três cores do preset. As mesmas dos apps
// (servers/lib/rolePaint.ts, com um teste que confere).
var HolographicColors = [3]int{0xA9C9FF, 0xFFBBEC, 0xFFC3A0}

const maxColor = 0xFFFFFF

// changesColor: o pedido mexe na cor ou no estilo dela.
func (in Input) changesColor() bool {
	return in.Color != nil || in.ClearColor || in.ColorStyle != nil || in.ColorSecondary != nil
}

// applyColor valida e copia a cor de in para role.
func applyColor(role *Role, in Input) error {
	if !in.changesColor() {
		return nil
	}
	if in.ClearColor {
		role.Color, role.ColorStyle, role.ColorSecondary = nil, StyleSolid, nil
		return nil
	}
	first, second := pick(in.Color, role.Color), pick(in.ColorSecondary, role.ColorSecondary)
	style := styleOf(role, in)
	switch style {
	case StyleSolid:
		second = nil
	case StyleGradient:
		if first == nil || second == nil {
			return ErrInvalidColor
		}
	case StyleHolographic:
		preset := HolographicColors[0]
		first, second = &preset, nil
	default:
		return ErrInvalidColor
	}
	if !validColor(first) || !validColor(second) {
		return ErrInvalidColor
	}
	role.Color, role.ColorStyle, role.ColorSecondary = first, style, second
	return nil
}

// styleOf: o estilo pedido. Cor sem estilo é o app antigo, que só conhece a
// cor lisa; só a segunda cor mantém o estilo que o cargo tem.
func styleOf(role *Role, in Input) string {
	switch {
	case in.ColorStyle != nil:
		return *in.ColorStyle
	case in.Color != nil:
		return StyleSolid
	default:
		return role.ColorStyle
	}
}

// pick: uma cópia do valor pedido ou, sem ele, o atual.
func pick(asked, current *int) *int {
	if asked == nil {
		return current
	}
	color := *asked
	return &color
}

// validColor: 0xRRGGBB, ou nenhuma.
func validColor(color *int) bool {
	return color == nil || (*color >= 0 && *color <= maxColor)
}
