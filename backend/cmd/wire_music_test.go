package main

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/channel"

	"github.com/jackc/pgx/v5"
)

// fakeMusicChannels: o canal do pedido e o #musica (nil = foi apagado).
type fakeMusicChannels struct {
	origin, maestro *channel.Channel
	err             error
}

func (f fakeMusicChannels) FindByID(context.Context, string) (*channel.Channel, error) {
	if f.err != nil {
		return nil, f.err
	}
	if f.origin == nil {
		return nil, pgx.ErrNoRows
	}
	return f.origin, nil
}

func (f fakeMusicChannels) SystemChannel(context.Context, string) (*channel.Channel, error) {
	if f.maestro == nil {
		return nil, channel.ErrChannelNotFound
	}
	return f.maestro, nil
}

// O Maestro fala no #musica; se ele foi apagado (ADR 0141), no canal do pedido.
func TestMusicMessageChannel(t *testing.T) {
	general := &channel.Channel{ID: "geral", ServerID: "s1"}
	maestro := &channel.Channel{ID: "musica", ServerID: "s1"}
	broken := errors.New("banco fora")

	for name, tc := range map[string]struct {
		channels fakeMusicChannels
		want     string
		err      error
	}{
		"com o #musica":                      {fakeMusicChannels{origin: general, maestro: maestro}, "musica", nil},
		"sem o #musica":                      {fakeMusicChannels{origin: general}, "geral", nil},
		"pedido feito no #musica já apagado": {fakeMusicChannels{}, "", nil},
		"falha de verdade não vira silêncio": {fakeMusicChannels{err: broken}, "", broken},
	} {
		got, err := musicMessageChannel(context.Background(), tc.channels, "geral")
		if got != tc.want || !errors.Is(err, tc.err) {
			t.Errorf("%s: %q, %v; want %q, %v", name, got, err, tc.want, tc.err)
		}
	}
}
