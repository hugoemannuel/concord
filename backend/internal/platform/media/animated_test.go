package media

import "testing"

func TestIsAnimated(t *testing.T) {
	webp := func(chunk string, flags byte) []byte {
		return append([]byte("RIFF\x00\x00\x00\x00WEBP"+chunk+"\x0a\x00\x00\x00"), flags, 0, 0, 0)
	}
	casos := map[string]struct {
		head []byte
		tipo string
		quer bool
	}{
		"gif":                    {[]byte("GIF89a"), "image/gif", true},
		"webp animado":           {webp("VP8X", 0x02), "image/webp", true},
		"webp animado com alfa":  {webp("VP8X", 0x12), "image/webp", true},
		"webp estendido parado":  {webp("VP8X", 0x10), "image/webp", false},
		"webp simples":           {webp("VP8 ", 0x02), "image/webp", false},
		"webp cortado":           {[]byte("RIFF\x00\x00\x00\x00WEBPVP8X"), "image/webp", false},
		"webp cortado no começo": {[]byte("RIFF"), "image/webp", false},
		"png":                    {[]byte("\x89PNG\r\n\x1a\n"), "image/png", false},
	}
	for nome, c := range casos {
		if got := IsAnimated(c.head, c.tipo); got != c.quer {
			t.Errorf("%s: %v, quer %v", nome, got, c.quer)
		}
	}
}
