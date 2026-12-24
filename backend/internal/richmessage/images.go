package richmessage

import "strings"

// attachmentScheme: "attachment://foto.png" aponta para um arquivo do mesmo envio.
const attachmentScheme = "attachment://"

// AttachmentName: o nome do arquivo de um "attachment://nome".
func AttachmentName(raw string) (string, bool) {
	name, ok := strings.CutPrefix(raw, attachmentScheme)
	return name, ok && name != ""
}

// ImageURLs: os endereços de imagem dos embeds, sem repetir.
func ImageURLs(embeds []Embed) []string {
	var out []string
	seen := map[string]bool{}
	for _, e := range embeds {
		for _, raw := range e.imageURLs() {
			if raw != "" && !seen[raw] {
				seen[raw] = true
				out = append(out, raw)
			}
		}
	}
	return out
}

func (e Embed) imageURLs() []string {
	var out []string
	for _, m := range []*Media{e.Image, e.Thumbnail} {
		if m != nil {
			out = append(out, m.URL)
		}
	}
	if e.Author != nil {
		out = append(out, e.Author.IconURL)
	}
	if e.Footer != nil {
		out = append(out, e.Footer.IconURL)
	}
	return out
}

// WithProxies devolve cópias dos embeds com a imagem guardada no servidor no
// lugar de cada endereço de fora (proxies: endereço -> cópia). A que não foi
// guardada sai do embed; se ela era tudo, fica o endereço dela em texto, para a
// mensagem não sumir.
func WithProxies(embeds []Embed, proxies map[string]string) []Embed {
	out := make([]Embed, 0, len(embeds))
	for _, e := range embeds {
		original := e.imageURLs()
		e.Image, e.Thumbnail = e.Image.proxied(proxies), e.Thumbnail.proxied(proxies)
		if e.Author != nil {
			a := *e.Author
			a.IconURL, a.ProxyIconURL = proxiedIcon(a.IconURL, proxies)
			e.Author = &a
		}
		if e.Footer != nil {
			f := *e.Footer
			f.IconURL, f.ProxyIconURL = proxiedIcon(f.IconURL, proxies)
			e.Footer = &f
		}
		if e.empty() {
			e.Description = lostImage(original)
		}
		out = append(out, e)
	}
	return out
}

// lostImage: o texto do embed que só tinha a imagem que não foi guardada.
func lostImage(urls []string) string {
	for _, raw := range urls {
		if IsWebURL(raw) {
			return raw
		}
	}
	return imageOnly
}

func (m *Media) proxied(proxies map[string]string) *Media {
	if m == nil || proxies[m.URL] == "" {
		return nil
	}
	return &Media{URL: m.URL, ProxyURL: proxies[m.URL]}
}

func proxiedIcon(raw string, proxies map[string]string) (url, proxy string) {
	if proxies[raw] == "" {
		return "", ""
	}
	return raw, proxies[raw]
}

// Proxies: endereço original -> cópia de cada imagem que os embeds já têm guardada.
func Proxies(embeds []Embed) map[string]string {
	out := map[string]string{}
	add := func(raw, proxy string) {
		if raw != "" && proxy != "" {
			out[raw] = proxy
		}
	}
	for _, e := range embeds {
		for _, m := range []*Media{e.Image, e.Thumbnail} {
			if m != nil {
				add(m.URL, m.ProxyURL)
			}
		}
		if e.Author != nil {
			add(e.Author.IconURL, e.Author.ProxyIconURL)
		}
		if e.Footer != nil {
			add(e.Footer.IconURL, e.Footer.ProxyIconURL)
		}
	}
	return out
}
