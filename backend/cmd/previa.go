package main

import (
	"log"
	"strings"

	"gin-quickstart/backend/internal/platform/previa"
)

// preview: a prévia do time (internal/platform/previa), montada uma vez com
// PREVIA_DO_TIME (lista de recursos: creditos, palpites; a conta da Riot
// segue palpites) e TECH_TEAM_USER_IDS, e dividida pelas ligações de
// créditos, palpites e Riot. Tirar um nome da lista abre o recurso para
// todo mundo ("nenhum" = nada em prévia). Nome desconhecido é ignorado,
// com uma linha de log.
func (a *app) preview() *previa.Gate {
	if a.previaGate != nil {
		return a.previaGate
	}
	gate, unknown := previa.New(envList("PREVIA_DO_TIME"), envList("TECH_TEAM_USER_IDS"))
	if len(unknown) > 0 {
		log.Printf("[previa] PREVIA_DO_TIME: ignorando nome desconhecido: %s", strings.Join(unknown, ", "))
	}
	a.previaGate = gate
	return gate
}
