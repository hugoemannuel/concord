package main

import "gin-quickstart/backend/internal/palpite"

// wireJogos: as contas de jogo e o Resolver de cada modo automático dos
// palpites: a Riot (lol e tft, ao vivo) e o Dota 2 (por histórico). Modo
// sem Resolver fica desligado.
func (a *app) wireJogos() map[palpite.Mode]palpite.Resolver {
	out := a.wireRiot()
	if r := a.wireDota(); r != nil {
		out[palpite.ModeDota] = r
	}
	return out
}
