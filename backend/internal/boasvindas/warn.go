package boasvindas

import (
	"context"
	"fmt"
	"log"
	"strings"
	"time"
)

// O aviso a quem usa um app que não conhece a tela das boas-vindas: na primeira
// vez que a pessoa é barrada, o Salinha Bot explica por DM o que falta e onde.

// Notifier: o Salinha Bot escrevendo na DM de alguém.
type Notifier interface {
	Notify(ctx context.Context, userID, text string) error
}

// ServerNames dá o nome do servidor.
type ServerNames interface {
	ServerName(ctx context.Context, serverID string) (string, error)
}

type warner struct {
	bot    Notifier
	names  ServerNames
	appURL string
}

const warnTimeout = 10 * time.Second

// SetWarner liga o aviso (no boot). appURL é o endereço da Salinha no navegador.
func (s *Service) SetWarner(bot Notifier, names ServerNames, appURL string) {
	s.warn = warner{bot: bot, names: names, appURL: strings.TrimRight(appURL, "/")}
}

// RulesRefused: alguém foi barrado por não ter aceitado as regras
// (permission.Service.OnRulesRefused). Não segura o pedido que foi barrado.
func (s *Service) RulesRefused(serverID, userID string) {
	if s.warn.bot == nil {
		return
	}
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), warnTimeout)
		defer cancel()
		if err := s.warnOnce(ctx, serverID, userID); err != nil {
			log.Printf("[boasvindas] avisar %s no servidor %s: %v", userID, serverID, err)
		}
	}()
}

func (s *Service) warnOnce(ctx context.Context, serverID, userID string) error {
	first, err := s.store.Warn(ctx, serverID, userID)
	if err != nil || !first {
		return err
	}
	name, err := s.warn.names.ServerName(ctx, serverID)
	if err != nil {
		return err
	}
	return s.warn.bot.Notify(ctx, userID, warnText(name, s.warn.appURL+"/servers/"+serverID))
}

func warnText(serverName, link string) string {
	return fmt.Sprintf("Para escrever, reagir e entrar em call em %s, falta aceitar as regras do servidor. "+
		"Se o seu app não mostrou as regras, atualize a Salinha ou abra o servidor pelo navegador: %s", serverName, link)
}
