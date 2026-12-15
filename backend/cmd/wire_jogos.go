package main

import "gin-quickstart/backend/internal/palpite"

// wireJogos: as contas de jogo e o Resolver de cada modo automático dos
// palpites: a Riot (lol e tft, ao vivo), o Dota 2 e o CS2 (por
// histórico). Modo sem Resolver fica desligado.
func (a *app) wireJogos() map[palpite.Mode]palpite.Resolver {
	out := a.wireRiot()
	if r := a.wireDota(); r != nil {
		out[palpite.ModeDota] = r
	}
	if r := a.wireCS2(); r != nil {
		out[palpite.ModeCS2] = r
	}
	return out
}
