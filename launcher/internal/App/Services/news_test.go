package services

import "testing"

// Los news.json guardan la ruta de su changelog con el prefijo "News/"
// (heredado del bucket). El backend sirve la carpeta News/ embebida, asi que
// esa ruta tiene que resolverse sin acabar en "News/News/...".
func TestCleanNewsRel(t *testing.T) {
	cases := []struct {
		name string
		in   string
		want string
	}{
		{"relativa", "StepLauncher-2.6.0/news.json", "StepLauncher-2.6.0/news.json"},
		{"con punto", "./StepLauncher-2.6.0/news.json", "StepLauncher-2.6.0/news.json"},
		{"con prefijo News", "News/StepLauncher-2.6.0/news.json", "StepLauncher-2.6.0/news.json"},
		{"con prefijo News y punto", "./News/index.json", "index.json"},
		{"banner de version", "News/StepLauncher-2.6.0/Banner.png", "StepLauncher-2.6.0/Banner.png"},
		{"backslash", `News\StepLauncher-2.6.0\news.json`, "StepLauncher-2.6.0/news.json"},
		{"indice", "index.json", "index.json"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := cleanNewsRel(c.in)
			if err != nil {
				t.Fatalf("cleanNewsRel(%q) devolvio error: %v", c.in, err)
			}
			if got != c.want {
				t.Fatalf("cleanNewsRel(%q) = %q, se esperaba %q", c.in, got, c.want)
			}
		})
	}
}

// Nada puede salirse de la carpeta News/.
func TestCleanNewsRelRechazaSalidas(t *testing.T) {
	for _, in := range []string{
		"../go.mod",
		"../../etc/passwd",
		"/etc/passwd",
		"News/../../go.mod",
		"",
		"   ",
	} {
		if got, err := cleanNewsRel(in); err == nil {
			t.Fatalf("cleanNewsRel(%q) = %q, se esperaba error", in, got)
		}
	}
}
