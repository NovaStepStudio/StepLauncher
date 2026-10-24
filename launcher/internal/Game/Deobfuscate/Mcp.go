package deobfuscate

import (
	"archive/zip"
	"context"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	downloads "StepLauncher/internal/Game/Downloads"
)

// Bases de los repositorios de mappings MCP (la era anterior a los mappings
// oficiales de Mojang, que empiezan en la 1.14.4).
const (
	// McpArchiveBase guarda los csv de nombres (methods/fields) y los srg.
	McpArchiveBase = "https://raw.githubusercontent.com/ModCoderPack/MCPMappingsArchive/master"
	// McpConfigBase guarda los tsrg notch->searge de MCPConfig.
	McpConfigBase = "https://raw.githubusercontent.com/MinecraftForge/MCPConfig/master"
	// McpVersionsPath es el índice de versiones del archive.
	McpVersionsPath = "versions.json"
)

// mcpStaleAfter: el índice MCP se re-descarga si es más viejo (así se
// descubren canales nuevos sin repetir la descarga en cada arranque).
const mcpStaleAfter = 24 * time.Hour

// McpChannel es un canal MCP resuelto: estable o snapshot, de la versión o
// de su donante.
type McpChannel struct {
	Kind   string // "stable" | "snapshot"
	Num    int
	CSVVer string // versión dueña de los csv (exacta o donante)
}

// Tag devuelve stable_22 o snapshot_20160301.
func (c McpChannel) Tag() string { return fmt.Sprintf("%s_%d", c.Kind, c.Num) }

// EnsureMcpMappings descarga y fusiona el mapeo MCP de la versión y devuelve
// (ruta del .srg notch->mcp, descripción).
//
// La cadena es: joined.srg (notch->searge) + methods/fields.csv (searge->mcp)
// se fusionan en Go en un único mcp.srg y se aplica con SpecialSource en una
// sola pasada. Sin Gradle: solo Java y los jars.
func EnsureMcpMappings(ctx context.Context, toolsDir, mcVersion, channelSpec string, logf func(string, ...interface{})) (string, string, error) {
	// El índice se revisa SIEMPRE primero: así la caducidad de 24 h funciona
	// aunque el .srg ya esté cacheado (puede haber canales nuevos aguas arriba
	// y el canal resolvedo cambiaría de carpeta).
	vmap, err := loadMcpVersions(ctx, toolsDir, logf)
	if err != nil {
		return "", "", err
	}
	ch, err := resolveMcpChannel(vmap, mcVersion, channelSpec)
	if err != nil {
		return "", "", err
	}
	cdir := filepath.Join(toolsDir, "mcp", mcVersion, fmt.Sprintf("%s-%d", ch.Kind, ch.Num))
	sdir := filepath.Join(toolsDir, "mcp", mcVersion, "shared")
	fused := filepath.Join(cdir, "mcp.srg")
	srcFile := filepath.Join(cdir, "source.txt")
	if st, err := os.Stat(fused); err == nil && st.Size() > 100*1024 {
		desc := ch.Tag() + " (" + ch.CSVVer + ", caché)"
		if raw, rerr := os.ReadFile(srcFile); rerr == nil {
			desc = strings.TrimSpace(string(raw))
		}
		logf("mcp.srg ya existe (%s) [%s]", fused, desc)
		return fused, desc, nil
	}
	if err := os.MkdirAll(cdir, 0o755); err != nil {
		return "", "", err
	}

	// 1. methods/fields.csv del canal (archive + espejos de Maven).
	zipBase := fmt.Sprintf("mcp_%s-%d-%s.zip", ch.Kind, ch.Num, ch.CSVVer)
	zipURLs := []string{
		fmt.Sprintf("%s/mcp_%s/%d-%s/%s", McpArchiveBase, ch.Kind, ch.Num, ch.CSVVer, zipBase),
		fmt.Sprintf("https://maven.minecraftforge.net/de/oceanlabs/mcp/mcp_%s/%d-%s/%s", ch.Kind, ch.Num, ch.CSVVer, zipBase),
		fmt.Sprintf("https://maven.neoforged.net/releases/de/oceanlabs/mcp/mcp_%s/%d-%s/%s", ch.Kind, ch.Num, ch.CSVVer, zipBase),
	}
	zipPath := filepath.Join(cdir, zipBase)
	if err := fetchFirst(ctx, zipURLs, zipPath, fmt.Sprintf("mcp %s %s", ch.Tag(), ch.CSVVer), 50*1024, logf); err != nil {
		return "", "", err
	}
	methods, err := extractZipMember(zipPath, "methods.csv", filepath.Join(cdir, "methods.csv"))
	if err != nil {
		return "", "", err
	}
	fields, err := extractZipMember(zipPath, "fields.csv", filepath.Join(cdir, "fields.csv"))
	if err != nil {
		return "", "", err
	}

	// 2. Notch->searge (compartido, independiente del canal).
	joined, notchNote, err := notchShared(ctx, sdir, mcVersion, logf)
	if err != nil {
		return "", "", err
	}
	desc := fmt.Sprintf("%s (%s)%s", ch.Tag(), ch.CSVVer, notchNote)
	if err := fuseMappings(joined, methods, fields, fused, logf); err != nil {
		return "", "", err
	}
	_ = os.WriteFile(srcFile, []byte(desc), 0o644)
	logf("mcp.srg fusionado [%s] -> %s", desc, fused)
	return fused, desc, nil
}

// loadMcpVersions lee el índice de versiones del archive (cacheado en
// tools/mcp/). Lo re-descarga si falta o si supera la caducidad.
func loadMcpVersions(ctx context.Context, toolsDir string, logf func(string, ...interface{})) (map[string]map[string][]json.RawMessage, error) {
	dir := filepath.Join(toolsDir, "mcp")
	idxPath := filepath.Join(dir, McpVersionsPath)
	reason := ""
	st, statErr := os.Stat(idxPath)
	switch {
	case statErr != nil:
		reason = "descargando el índice MCP"
	case time.Since(st.ModTime()) > mcpStaleAfter:
		reason = "índice MCP viejo, actualizando"
	}
	if reason != "" {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return nil, err
		}
		changed, ferr := fetchMcpVersionsJSON(ctx, McpArchiveBase+"/"+McpVersionsPath, idxPath, logf)
		if ferr != nil {
			if statErr != nil {
				return nil, fmt.Errorf("índice MCP: %w", ferr)
			}
			logf("No se pudo actualizar el índice MCP (%v); se usa la caché", ferr)
		} else if changed {
			logf("Índice MCP actualizado (%s)", reason)
		}
	}
	raw, err := os.ReadFile(idxPath)
	if err != nil {
		return nil, err
	}
	var vmap map[string]map[string][]json.RawMessage
	if err := json.Unmarshal(raw, &vmap); err != nil {
		return nil, fmt.Errorf("versions.json MCP: %w", err)
	}
	return vmap, nil
}

// fetchMcpVersionsJSON descarga el índice con ETag condicional para no gastar
// cuota de GitHub. Si aguas arriba no cambió (304) solo se reinicia la
// ventana de 24 h.
func fetchMcpVersionsJSON(ctx context.Context, url, dest string, logf func(string, ...interface{})) (bool, error) {
	reqCtx, cancel := context.WithTimeout(ctx, 60*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, url, nil)
	if err != nil {
		return false, err
	}
	req.Header.Set("User-Agent", userAgent)
	resp, err := downloads.DefaultHTTPClient().Do(req)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotModified {
		now := time.Now()
		_ = os.Chtimes(dest, now, now)
		return false, nil
	}
	if resp.StatusCode != http.StatusOK {
		return false, fmt.Errorf("GET %s: %s", url, resp.Status)
	}
	tmp := dest + ".tmp"
	f, err := os.Create(tmp)
	if err != nil {
		return false, err
	}
	_, err = io.Copy(f, resp.Body)
	f.Close()
	if err != nil {
		os.Remove(tmp)
		return false, err
	}
	if err := os.Rename(tmp, dest); err != nil {
		os.Remove(tmp)
		return false, err
	}
	return true, nil
}

// resolveMcpChannel interpreta la especificación del canal contra la versión
// y su donante: "stable", "snapshot" o un canal exacto (22, stable_22,
// 20160301, snapshot_20160301...).
func resolveMcpChannel(vmap map[string]map[string][]json.RawMessage, mc, spec string) (McpChannel, error) {
	spec = strings.ToLower(strings.TrimSpace(spec))
	cands := []string{mc}
	if d := stripPatch(mc); d != mc {
		cands = append(cands, d)
	}
	kind, num := "", 0
	switch {
	case spec == "" || spec == "stable":
		kind = "stable"
	case spec == "snapshot":
		kind = "snapshot"
	default:
		s := spec
		if rest, ok := strings.CutPrefix(s, "snapshot_"); ok {
			kind, s = "snapshot", rest
		} else if rest, ok := strings.CutPrefix(s, "snapshot"); ok {
			kind, s = "snapshot", strings.TrimPrefix(rest, "_")
		} else if rest, ok := strings.CutPrefix(s, "stable_"); ok {
			kind, s = "stable", rest
		} else if rest, ok := strings.CutPrefix(s, "stable"); ok {
			kind, s = "stable", strings.TrimPrefix(rest, "_")
		}
		n, err := strconv.Atoi(strings.TrimSpace(s))
		if err != nil {
			return McpChannel{}, fmt.Errorf("canal MCP inválido %q (stable|snapshot|22|stable_22|20160301)", spec)
		}
		if kind == "" {
			for _, cand := range cands {
				e, ok := vmap[cand]
				if !ok {
					continue
				}
				for _, k := range []string{"stable", "snapshot"} {
					for _, r := range e[k] {
						if m, _ := flexInt(r); m == n {
							return McpChannel{Kind: k, Num: n, CSVVer: cand}, nil
						}
					}
				}
			}
			return McpChannel{}, fmt.Errorf("el canal MCP %d no existe para %s", n, mc)
		}
		num = n
	}
	for _, cand := range cands {
		e, ok := vmap[cand]
		if !ok {
			continue
		}
		if num > 0 {
			for _, r := range e[kind] {
				if m, _ := flexInt(r); m == num {
					return McpChannel{Kind: kind, Num: num, CSVVer: cand}, nil
				}
			}
			continue
		}
		if best := bestStableKind(e, kind); best > 0 {
			return McpChannel{Kind: kind, Num: best, CSVVer: cand}, nil
		}
	}
	if num > 0 {
		return McpChannel{}, fmt.Errorf("el canal MCP %s_%d no existe para %s", kind, num, mc)
	}
	return McpChannel{}, fmt.Errorf("no hay canal MCP %s para %s (ni en su donante)", kind, mc)
}

// bestStableKind devuelve el número de canal más alto de un tipo.
func bestStableKind(entry map[string][]json.RawMessage, kind string) int {
	best := 0
	for _, r := range entry[kind] {
		n, err := flexInt(r)
		if err != nil {
			continue
		}
		if n > best {
			best = n
		}
	}
	return best
}

// flexInt lee un número del índice MCP (viene como texto JSON).
func flexInt(r json.RawMessage) (int, error) {
	s := strings.Trim(string(r), `"`)
	return strconv.Atoi(s)
}

// stripPatch quita el tercer componente: 1.12.2 -> 1.12.
func stripPatch(v string) string {
	parts := strings.Split(v, ".")
	if len(parts) > 2 {
		return strings.Join(parts[:2], ".")
	}
	return v
}

// notchShared resuelve el notch en la carpeta compartida: srg legacy exacto ->
// tsrg de MCPConfig exacto -> srg legacy del donante.
func notchShared(ctx context.Context, sdir, mc string, logf func(string, ...interface{})) (string, string, error) {
	if err := os.MkdirAll(sdir, 0o755); err != nil {
		return "", "", err
	}
	joined, err := legacySrg(ctx, sdir, mc, logf)
	if err == nil {
		return joined, "", nil
	}
	logf("Sin srg legacy para %s; se prueba el tsrg de MCPConfig", mc)
	tsrgPath := filepath.Join(sdir, "joined.tsrg")
	converted := filepath.Join(sdir, "joined-from-tsrg.srg")
	if _, err := os.Stat(converted); err == nil {
		logf("tsrg de MCPConfig en caché (%s, sin descargar)", mc)
		return converted, " +tsrg MCPConfig", nil
	}
	tsrgURL := fmt.Sprintf("%s/versions/release/%s/joined.tsrg", McpConfigBase, mc)
	tmp := tsrgPath + ".tmp"
	if derr := downloadText(ctx, tsrgURL, tmp); derr == nil {
		if fi, serr := os.Stat(tmp); serr == nil && fi.Size() >= 100*1024 {
			os.Remove(tsrgPath)
			if rerr := os.Rename(tmp, tsrgPath); rerr == nil {
				if terr := tsrgToLegacy(tsrgPath, converted); terr == nil {
					return converted, " +tsrg MCPConfig", nil
				} else {
					logf("tsrg inválido: %v", terr)
				}
			}
		}
		os.Remove(tmp)
	}
	if donor := stripPatch(mc); donor != mc {
		if joined, err := legacySrg(ctx, sdir, donor, logf); err == nil {
			return joined, fmt.Sprintf(" +donante %s (lo validará el sondeo)", donor), nil
		}
	}
	return "", "", fmt.Errorf("sin notch para %s: ni srg legacy, ni tsrg de MCPConfig, ni donante", mc)
}

// legacySrg descarga el zip srg legacy de la versión y extrae el joined.srg.
func legacySrg(ctx context.Context, dir, ver string, logf func(string, ...interface{})) (string, error) {
	srgZip := filepath.Join(dir, fmt.Sprintf("mcp-%s-srg.zip", ver))
	srgURLs := []string{fmt.Sprintf("%s/mcp/%s/mcp-%s-srg.zip", McpArchiveBase, ver, ver)}
	if err := fetchFirst(ctx, srgURLs, srgZip, "mcp srg "+ver, 50*1024, logf); err != nil {
		return "", err
	}
	return extractZipMember(srgZip, "joined.srg", filepath.Join(dir, "joined.srg"))
}

// downloadText descarga un fichero de texto plano.
func downloadText(ctx context.Context, url, dest string) error {
	reqCtx, cancel := context.WithTimeout(ctx, 60*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", userAgent)
	resp, err := downloads.DefaultHTTPClient().Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("GET %s: %s", url, resp.Status)
	}
	f, err := os.Create(dest)
	if err != nil {
		return err
	}
	_, err = io.Copy(f, resp.Body)
	f.Close()
	return err
}

// extractZipMember extrae un miembro del zip a dest (si ya existe, no se
// vuelve a extraer).
func extractZipMember(zipPath, member, dest string) (string, error) {
	if _, err := os.Stat(dest); err == nil {
		return dest, nil
	}
	zr, err := zip.OpenReader(zipPath)
	if err != nil {
		return "", err
	}
	defer zr.Close()
	for _, f := range zr.File {
		base := f.Name
		if i := strings.LastIndex(base, "/"); i >= 0 {
			base = base[i+1:]
		}
		if base != member {
			continue
		}
		rc, err := f.Open()
		if err != nil {
			return "", err
		}
		out, err := os.Create(dest)
		if err != nil {
			rc.Close()
			return "", err
		}
		_, err = io.Copy(out, rc)
		rc.Close()
		out.Close()
		if err != nil {
			return "", err
		}
		return dest, nil
	}
	return "", fmt.Errorf("%s no está en %s", member, zipPath)
}

// fuseMappings combina joined.srg + los csv en mcp.srg (notch->mcp en una
// pasada). Las clases (CL/PK) se copian tal cual: searge == mcp. En los
// miembros (FD/MD) se sustituye el nombre searge por el MCP; los
// descriptores derechos ya vienen en el namespace final y se dejan intactos.
func fuseMappings(joinedSRG, methodsCSV, fieldsCSV, out string, logf func(string, ...interface{})) error {
	methods, err := readCSVMap(methodsCSV)
	if err != nil {
		return err
	}
	fields, err := readCSVMap(fieldsCSV)
	if err != nil {
		return err
	}
	data, err := os.ReadFile(joinedSRG)
	if err != nil {
		return err
	}
	var b strings.Builder
	var nCL, nFD, nMD, namedMD, namedFD int
	for _, line := range strings.Split(string(data), "\n") {
		line = strings.TrimRight(line, "\r")
		if line == "" {
			continue
		}
		switch {
		case strings.HasPrefix(line, "PK: ") || strings.HasPrefix(line, "CL: "):
			b.WriteString(line + "\n")
			nCL++
		case strings.HasPrefix(line, "FD: "):
			// FD: notchOwner/notchName seargeOwner/seargeName
			t := strings.Fields(line[4:])
			if len(t) != 2 {
				return fmt.Errorf("FD malformado: %q", line)
			}
			owner, name := splitMember(t[1])
			if mcp, ok := fields[name]; ok {
				name = mcp
				namedFD++
			}
			b.WriteString("FD: " + t[0] + " " + owner + "/" + name + "\n")
			nFD++
		case strings.HasPrefix(line, "MD: "):
			// MD: notchOwner/notchName notchDesc seargeOwner/seargeName seargeDesc
			t := strings.Fields(line[4:])
			if len(t) != 4 {
				return fmt.Errorf("MD malformado: %q", line)
			}
			owner, name := splitMember(t[2])
			if mcp, ok := methods[name]; ok {
				name = mcp
				namedMD++
			}
			b.WriteString("MD: " + t[0] + " " + t[1] + " " + owner + "/" + name + " " + t[3] + "\n")
			nMD++
		default:
			return fmt.Errorf("línea SRG desconocida: %q", line)
		}
	}
	// Validación suelta: un mapeo roto no debe colarse.
	if nCL < 500 || nMD < 1000 || len(methods) < 1000 || len(fields) < 1000 {
		return fmt.Errorf("mapeo incompleto: CL=%d MD=%d methods=%d fields=%d", nCL, nMD, len(methods), len(fields))
	}
	if err := os.WriteFile(out, []byte(b.String()), 0o644); err != nil {
		return err
	}
	logf("Fusión MCP: CL/PK=%d FD=%d MD=%d (methods.csv=%d fields.csv=%d)", nCL, nFD, nMD, len(methods), len(fields))
	return nil
}

// tsrgToLegacy convierte el joined.tsrg de MCPConfig (notch->searge, sin
// cabecera, clases sin prefijo y miembros indentados) al SRG legacy que
// entiende fuseMappings. Los descriptores derechos se convierten de notch a
// searge con el mapa de clases.
func tsrgToLegacy(tsrgPath, legacyPath string) error {
	data, err := os.ReadFile(tsrgPath)
	if err != nil {
		return err
	}
	type mem struct {
		kind             string // "F" o "M"
		name, desc, srgn string
	}
	type cls struct {
		notch, srg string
		members    []mem
	}
	var classes []cls
	classMap := map[string]string{}
	cur := -1
	for i, raw := range strings.Split(string(data), "\n") {
		line := strings.TrimRight(raw, "\r")
		if strings.TrimSpace(line) == "" {
			continue
		}
		if strings.HasPrefix(line, "\t") || strings.HasPrefix(line, " ") {
			if cur < 0 {
				return fmt.Errorf("tsrg:%d miembro sin clase: %q", i+1, line)
			}
			t := strings.Fields(strings.TrimSpace(line))
			switch len(t) {
			case 2:
				classes[cur].members = append(classes[cur].members, mem{"F", t[0], "", t[1]})
			case 3:
				classes[cur].members = append(classes[cur].members, mem{"M", t[0], t[1], t[2]})
			default:
				return fmt.Errorf("tsrg:%d miembro malformado: %q", i+1, line)
			}
			continue
		}
		t := strings.Fields(line)
		if len(t) != 2 {
			return fmt.Errorf("tsrg:%d clase malformada: %q", i+1, line)
		}
		classes = append(classes, cls{t[0], t[1], nil})
		classMap[t[0]] = t[1]
		cur = len(classes) - 1
	}
	if len(classes) < 500 {
		return fmt.Errorf("tsrg con solo %d clases, posible fichero corrupto", len(classes))
	}
	var b strings.Builder
	for _, c := range classes {
		fmt.Fprintf(&b, "CL: %s %s\n", c.notch, c.srg)
		for _, mm := range c.members {
			if mm.kind == "F" {
				fmt.Fprintf(&b, "FD: %s/%s %s/%s\n", c.notch, mm.name, c.srg, mm.srgn)
			} else {
				fmt.Fprintf(&b, "MD: %s/%s %s %s/%s %s\n",
					c.notch, mm.name, mm.desc, c.srg, mm.srgn, remapDesc(mm.desc, classMap))
			}
		}
	}
	return os.WriteFile(legacyPath, []byte(b.String()), 0o644)
}

// remapDesc reescribe un descriptor JVM cambiando Lnotch; por su searge.
func remapDesc(desc string, cls map[string]string) string {
	var b strings.Builder
	for i := 0; i < len(desc); {
		if desc[i] != 'L' {
			b.WriteByte(desc[i])
			i++
			continue
		}
		j := strings.IndexByte(desc[i:], ';')
		if j < 0 {
			b.WriteString(desc[i:])
			break
		}
		name := desc[i+1 : i+j]
		if s, ok := cls[name]; ok {
			name = s
		}
		b.WriteString("L" + name + ";")
		i += j + 1
	}
	return b.String()
}

// splitMember separa "owner/nombre" en sus dos partes.
func splitMember(ref string) (owner, name string) {
	if i := strings.LastIndex(ref, "/"); i >= 0 {
		return ref[:i], ref[i+1:]
	}
	return "", ref
}

// readCSVMap lee methods/fields.csv (searge,nombre,...) -> searge:mcp.
func readCSVMap(path string) (map[string]string, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	r := csv.NewReader(f)
	r.FieldsPerRecord = -1
	records, err := r.ReadAll()
	if err != nil {
		return nil, fmt.Errorf("csv %s: %w", path, err)
	}
	m := map[string]string{}
	for _, rec := range records {
		if len(rec) < 2 || rec[0] == "searge" || rec[0] == "" {
			continue
		}
		m[strings.TrimSpace(rec[0])] = strings.TrimSpace(rec[1])
	}
	return m, nil
}
