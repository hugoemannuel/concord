package bodylimit

import (
	"io"
	"net/http"
	"time"
)

// lingerFor: quanto a conexão espera depois de uma recusa (o mesmo que o net/http espera
// quando ele mesmo cuida disso).
const lingerFor = 500 * time.Millisecond

// trackedBody sabe se o corpo do pedido foi lido até o fim.
type trackedBody struct {
	io.ReadCloser
	done bool
}

func (b *trackedBody) Read(p []byte) (int, error) {
	n, err := b.ReadCloser.Read(p)
	b.done = b.done || err != nil
	return n, err
}

// linger manda a resposta e continua lendo (e jogando fora) o corpo que sobrou por um instante.
// O Caddy abre cada conexão com "Connection: close" (keepalive off), e nesse caso o net/http
// fecha na hora com corpo por ler: quem ainda estava enviando recebia um 502 no lugar da
// recusa ("sem espaço", "sem permissão").
func (b *trackedBody) linger(w http.ResponseWriter) {
	if b.done || b.ReadCloser == http.NoBody {
		return
	}
	conn := http.NewResponseController(w)
	if conn.SetReadDeadline(time.Now().Add(lingerFor)) != nil || conn.Flush() != nil {
		return
	}
	_, _ = io.Copy(io.Discard, b)
}
