package riotapi

import (
	"context"
	"net/url"
)

// Teamfight Tactics: partida em andamento (spectator-tft-v5, mesmo formato
// do spectator do LoL) e partida terminada (tft-match-v1). O PUUID é cifrado
// por chave: o do TFT precisa vir da chave que fala com o TFT. ADR 0103.

// TFTParticipant: o que importa de cada jogador numa partida de TFT
// terminada. Placement vai de 1 a 8 (no Double Up, a colocação de cada um).
type TFTParticipant struct {
	PUUID     string
	Placement int
}

// TFTMatch: a partida de TFT terminada.
type TFTMatch struct {
	QueueID      int
	Participants []TFTParticipant
}

type tftMatchJSON struct {
	Info struct {
		QueueID      int `json:"queue_id"`
		QueueIDCamel int `json:"queueId"`
		Participants []struct {
			PUUID     string `json:"puuid"`
			Placement int    `json:"placement"`
		} `json:"participants"`
	} `json:"info"`
}

// TFTActiveGame: a partida de TFT em andamento de puuid na plataforma;
// false se não está jogando (404).
func (c *Client) TFTActiveGame(ctx context.Context, platform, puuid string) (Game, bool, error) {
	var out gameJSON
	err := c.get(ctx, platform, "/lol/spectator/tft/v5/active-games/by-puuid/"+url.PathEscape(puuid), "partida de TFT ao vivo", &out)
	if found, err := foundOr(err); !found {
		return Game{}, false, err
	}
	return out.game(), true, nil
}

// TFTMatch: a partida de TFT terminada; false se ainda não foi publicada
// (404).
func (c *Client) TFTMatch(ctx context.Context, region, matchID string) (TFTMatch, bool, error) {
	var out tftMatchJSON
	err := c.get(ctx, region, "/tft/match/v1/matches/"+url.PathEscape(matchID), "partida de TFT", &out)
	if found, err := foundOr(err); !found {
		return TFTMatch{}, false, err
	}
	return out.match(), true, nil
}

// match: a fila (queue_id ou, sem ele, queueId) e a colocação de cada um.
func (out tftMatchJSON) match() TFTMatch {
	m := TFTMatch{QueueID: out.Info.QueueID, Participants: make([]TFTParticipant, len(out.Info.Participants))}
	if m.QueueID == 0 {
		m.QueueID = out.Info.QueueIDCamel
	}
	for i, p := range out.Info.Participants {
		m.Participants[i] = TFTParticipant{PUUID: p.PUUID, Placement: p.Placement}
	}
	return m
}
