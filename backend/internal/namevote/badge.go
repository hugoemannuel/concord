package namevote

import (
	"context"
	"fmt"
	"log"
)

// BadgeGranter dá o badge lendário de quem sugeriu o nome vencedor
// (internal/badge, categoria "batismo"; ligado em cmd/wire_namevote.go).
// Rodar de novo para a mesma pessoa não duplica.
type BadgeGranter interface {
	GrantBatismo(ctx context.Context, userID string) error
}

// Frases da DM ao time sobre o badge. A votação é consultiva: se o time
// escolher outro nome, ou no empate, o badge é dado à mão (docs/HOSPEDAGEM.md).
const badgeNoWinnerLine = "Nenhum nome ficou sozinho no topo, então ninguém ganhou o badge lendário da votação: concedam à mão a quem sugeriu o nome escolhido (SQL em docs/HOSPEDAGEM.md)."

func badgeGrantedLine(author string) string {
	return fmt.Sprintf("**%s**, que sugeriu o nome, ganhou o badge lendário da votação. Se o nome escolhido for outro, troquem à mão (SQL em docs/HOSPEDAGEM.md).", author)
}

func badgeFailedLine(author string) string {
	return fmt.Sprintf("Não deu para dar o badge lendário da votação a **%s**, que sugeriu o nome: concedam à mão (SQL em docs/HOSPEDAGEM.md).", author)
}

// WithBadge liga o badge do nome vencedor; sem ele, ninguém ganha nada.
func (s *Service) WithBadge(g BadgeGranter) *Service {
	s.badge = g
	return s
}

// winner: o único nome mais votado, com pelo menos 1 voto; false no empate
// ou sem votos.
func winner(t Tally) (Option, bool) {
	if t.Total == 0 {
		return Option{}, false
	}
	// Com votos, o primeiro tem pelo menos 1.
	top := leaders(ranked(t.Options))
	if len(top) > 1 {
		return Option{}, false
	}
	return top[0], true
}

// grantBadge dá o badge ao autor do vencedor e devolve a frase para o fim
// da DM ("\n..."), ou "" com o badge desligado. Falha só vai para o log.
func (s *Service) grantBadge(ctx context.Context, t Tally) string {
	if s.badge == nil {
		return ""
	}
	w, ok := winner(t)
	if !ok {
		return "\n" + badgeNoWinnerLine
	}
	if err := s.badge.GrantBatismo(ctx, w.AuthorID); err != nil {
		log.Printf("[namevote] badge do nome para %s: %v", w.AuthorID, err)
		return "\n" + badgeFailedLine(w.AuthorUsername)
	}
	return "\n" + badgeGrantedLine(w.AuthorUsername)
}
