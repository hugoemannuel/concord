package music

import (
	"bufio"
	"context"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
)

// Mede quantas músicas a segunda fonte entrega, pelo caminho de verdade (busca, escolha e
// download). Só roda com MUSIC_SAMPLE, um arquivo com um pedido por linha:
//
//	MUSIC_SAMPLE=lista.txt MUSIC_YTDLP=yt-dlp go test ./internal/music -run SegundaFonte -v
//
// O título escolhido sai na tela para conferir a olho: achar um cover não conta.
func TestMedeSegundaFonte(t *testing.T) {
	list, err := os.Open(os.Getenv("MUSIC_SAMPLE"))
	if err != nil {
		t.Skip("MUSIC_SAMPLE não definido")
	}
	defer list.Close()
	y := NewYTDLP(firstOf(os.Getenv("MUSIC_YTDLP"), "yt-dlp"), "", "", ExecRunner)
	dir := t.TempDir()

	var wg sync.WaitGroup
	var mu sync.Mutex
	asked, played := 0, 0
	turn := make(chan struct{}, 5) // mais que isso as fontes seguram as respostas
	for lines := bufio.NewScanner(list); lines.Scan(); {
		query := strings.TrimSpace(lines.Text())
		if query == "" {
			continue
		}
		asked++
		wg.Go(func() {
			turn <- struct{}{}
			defer func() { <-turn }()
			result := measureOne(t.Context(), y, query, dir)
			mu.Lock()
			defer mu.Unlock()
			if result.ok {
				played++
			}
			t.Log(result.text)
		})
	}
	wg.Wait()
	t.Logf("tocam %d de %d", played, asked)
}

type measured struct {
	ok   bool
	text string
}

func measureOne(ctx context.Context, y *YTDLP, query, dir string) measured {
	ctx, cancel := context.WithTimeout(ctx, downloadTimeout)
	defer cancel()
	found, err := y.Search(ctx, query, 1)
	if err != nil || len(found) == 0 {
		return measured{text: query + ": a busca falhou"}
	}
	start := time.Now()
	audio, err := y.AlternativeAudio(ctx, found[0], dir)
	took := time.Since(start).Round(100 * time.Millisecond).String()
	if err != nil {
		return measured{text: "não  " + took + "  " + found[0].Title}
	}
	return measured{ok: true, text: "toca " + took + "  " + found[0].Title + " → " + audio.Title + " (" + FormatDuration(audio.DurationMs) + ")"}
}
