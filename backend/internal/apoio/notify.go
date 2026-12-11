package apoio

import (
	"fmt"
	"strings"
)

// Textos do Salinha Bot (aprovados na spec).

func paidText(cents, pos int) string {
	text := fmt.Sprintf("Recebemos seu apoio de %s. Obrigado por ajudar a Salinha a se tornar real!", formatBRL(cents))
	if pos > 0 {
		text += fmt.Sprintf(" Você está em %dº na campanha.", pos)
	}
	return text
}

func closedWinnerText(pos int) string {
	return fmt.Sprintf("A campanha fechou e você terminou em %dº. A badge Coração da Salinha é sua para sempre. Obrigado por ajudar a Salinha a se tornar real.", pos)
}

const closedSupporterText = "A campanha fechou. Obrigado por ter apoiado a Salinha: sem gente assim, ela não existiria."

const lostSpotText = "Um Pix seu foi devolvido e você saiu do top 10 da campanha, então a badge Coração da Salinha saiu do seu perfil."

func gainedSpotText(pos int) string {
	return fmt.Sprintf("Uma vaga abriu no top 10 da campanha e agora ela é sua: você terminou em %dº e ganhou a badge Coração da Salinha.", pos)
}

// formatBRL: 2550 vira "R$ 25,50"; 100000 vira "R$ 1.000,00".
func formatBRL(cents int) string {
	reais := fmt.Sprint(cents / 100)
	var b strings.Builder
	for i, r := range reais {
		if i > 0 && (len(reais)-i)%3 == 0 {
			b.WriteByte('.')
		}
		b.WriteRune(r)
	}
	return fmt.Sprintf("R$ %s,%02d", b.String(), cents%100)
}
