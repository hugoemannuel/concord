package serverprofile

import (
	"slices"
	"strings"
)

// A parte do fundo do servidor feita à mão (#943, ADR 0148): a cor do fundo, da borda e
// do texto, e o desfoque e a posição da imagem. O app monta o CSS; daqui só sai dado
// validado.

// MaxThemeBlur é o desfoque máximo da imagem, em px (o mesmo do tema próprio da pessoa).
const MaxThemeBlur = 20

// ThemePositions: onde a imagem se apoia quando não cabe inteira; vazio = no centro. O
// CSS de cada uma fica no app (features/appearance/lib/imagePosition.ts).
var ThemePositions = []string{
	"top-left", "top", "top-right", "left", "right", "bottom-left", "bottom", "bottom-right",
}

// cleanTheme valida o fundo pedido. Sem a parte feita à mão (nil: quem salvou é um app
// que não a conhece), fica a que já havia; vazia, volta ao padrão.
func cleanTheme(current *ThemeCustom) func(Theme) (Theme, error) {
	return func(theme Theme) (Theme, error) {
		if !starterPattern.MatchString(theme.Starter) || !validImage(theme.Image) {
			return theme, invalid("fundo inválido")
		}
		if theme.Dim < 0 || theme.Dim > 100 {
			return theme, invalid("escurecimento inválido")
		}
		if theme.Custom == nil {
			theme.Custom = current
			return theme, nil
		}
		custom, err := cleanThemeCustom(*theme.Custom)
		theme.Custom = custom
		return theme, err
	}
}

// cleanThemeCustom: as cores em minúsculas e o ângulo só no degradê; nil = tudo no padrão.
func cleanThemeCustom(c ThemeCustom) (*ThemeCustom, error) {
	colors, colorsErr := cleanColors(c.Colors)
	border, borderErr := cleanOptionalColor(c.Border)
	text, textErr := cleanOptionalColor(c.Text)
	if err := firstError(colorsErr, borderErr, textErr, checkThemeNumbers(c)); err != nil {
		return nil, err
	}
	out := ThemeCustom{Colors: colorsFromDB(colors), Border: border, Text: text, Blur: c.Blur, Position: c.Position}
	if len(colors) > 1 {
		out.Angle = c.Angle
	}
	if out.empty() {
		return nil, nil
	}
	return &out, nil
}

func checkThemeNumbers(c ThemeCustom) error {
	if c.Angle < 0 || c.Angle > MaxBannerAngle {
		return invalid("ângulo do fundo inválido")
	}
	if c.Blur < 0 || c.Blur > MaxThemeBlur {
		return invalid("desfoque inválido")
	}
	if c.Position != "" && !slices.Contains(ThemePositions, c.Position) {
		return invalid("posição da imagem inválida")
	}
	return nil
}

// cleanOptionalColor: uma cor #rrggbb em minúsculas ou vazio (automática).
func cleanOptionalColor(color string) (string, error) {
	color = strings.ToLower(color)
	if color != "" && !colorPattern.MatchString(color) {
		return "", invalid("cor do fundo inválida")
	}
	return color, nil
}

func (c ThemeCustom) empty() bool {
	return len(c.Colors) == 0 && c.Border == "" && c.Text == "" && c.Blur == 0 && c.Position == ""
}

// customOrEmpty: o que o banco e a auditoria leem quando não há nada feito à mão.
func customOrEmpty(t Theme) ThemeCustom {
	if t.Custom == nil {
		return ThemeCustom{}
	}
	return *t.Custom
}
