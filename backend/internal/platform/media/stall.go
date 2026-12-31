package media

import (
	"io"
	"net/http"
	"time"
)

// StallTimeout: quanto um upload pode ficar sem mandar nada. Rede lenta não conta (cada pedaço
// que chega zera o relógio); conexão que morreu no meio solta o arquivo e a vaga.
const StallTimeout = 2 * time.Minute

// stallBody dá um prazo a cada leitura do corpo, e não ao envio inteiro: 100 MB numa conexão
// ruim demoram, e tudo bem.
type stallBody struct {
	io.ReadCloser
	conn    *http.ResponseController
	timeout time.Duration
}

func newStallBody(w http.ResponseWriter, body io.ReadCloser, timeout time.Duration) *stallBody {
	return &stallBody{ReadCloser: body, conn: http.NewResponseController(w), timeout: timeout}
}

// Read: sem prazo na conexão (httptest, por exemplo) lê do mesmo jeito.
func (b *stallBody) Read(p []byte) (int, error) {
	_ = b.conn.SetReadDeadline(time.Now().Add(b.timeout))
	n, err := b.ReadCloser.Read(p)
	if err != nil {
		// Acabou (ou caiu): o prazo não pode sobrar para o resto do pedido.
		_ = b.conn.SetReadDeadline(time.Time{})
	}
	return n, err
}
