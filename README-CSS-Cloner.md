# CSS Dependency Cloner

Ein umfassendes Tool zum Analysieren und lokalen Klonen von externen CSS-Dependencies für bessere Performance und Offline-Verfügbarkeit.

## 🎯 Features

### Node.js Script (`css-dependency-cloner.js`)

- **Automatische Erkennung** von externen CSS-Dependencies in HTML-Dateien
- **Google Fonts Support**: Lädt CSS und Font-Dateien lokal herunter
- **Font Awesome Support**: Klont Font Awesome CSS und Icons
- **Font-Optimierung**: Konvertiert @font-face URLs zu lokalen Pfaden
- **Backup-Erstellung**: Erstellt automatisch Backups der Original-HTML-Dateien
- **Detaillierte Berichte**: Generiert JSON-Berichte über den Kloning-Prozess
- **Batch-Verarbeitung**: Verarbeitet mehrere HTML-Dateien gleichzeitig

### Browser Analyzer (`css-analyzer.js`)

- **Live-Analyse** von CSS-Dependencies im Browser
- **Font-Erkennung**: Analysiert geladene und verfügbare Fonts
- **Performance-Insights**: Zeigt Größe und Ladezeiten
- **Download-Commands**: Generiert curl/wget Befehle für manuelles Herunterladen
- **CORS-kompatibel**: Funktioniert auch mit externen Stylesheets

## 🚀 Schnellstart

### Automatisch mit Batch-Script (Windows)

```bash
# Führe das Batch-Script aus
clone-css-dependencies.bat
```

### Manuell mit Node.js

```bash
# Alle HTML-Dateien verarbeiten
node css-dependency-cloner.js *.html

# Einzelne Datei mit Details
node css-dependency-cloner.js --verbose index.html

# Custom Output-Verzeichnis
node css-dependency-cloner.js --output-dir ./local-assets *.html
```

### Im Browser (für Live-Analyse)

```html
<!-- Füge das Script zu deiner HTML-Seite hinzu -->
<script src="css-analyzer.js"></script>

<script>
  // Analysiere die aktuelle Seite
  const results = CSSAnalyzer.analyze();

  // Exportiere Ergebnisse als JSON
  const jsonReport = CSSAnalyzer.export();

  // Generiere Download-Commands
  const commands = CSSAnalyzer.downloadCommands();
</script>
```

## 📁 Verzeichnisstruktur nach dem Klonen

```
assets/
├── css/
│   ├── google-fonts-playfair-inter.css
│   ├── font-awesome.css
│   └── ...
├── fonts/
│   ├── playfair-display-regular-a1b2c3d4.woff2
│   ├── inter-400-e5f6g7h8.woff2
│   ├── fa-solid-900-i9j0k1l2.woff2
│   └── ...
└── clone-report.json
```

## 🔧 Konfiguration

### Command Line Optionen

| Option         | Beschreibung              | Beispiel               |
| -------------- | ------------------------- | ---------------------- |
| `--verbose`    | Detaillierte Ausgabe      | `--verbose`            |
| `--output-dir` | Custom Output-Verzeichnis | `--output-dir ./local` |
| `--help`       | Hilfe anzeigen            | `--help`               |

### Programmmatische Verwendung

```javascript
const CSSDepencyCloner = require("./css-dependency-cloner");

const cloner = new CSSDepencyCloner({
  baseDir: "/path/to/project",
  outputDir: "/path/to/assets",
  verbose: true,
});

await cloner.cloneDependencies(["index.html", "service.html"]);
```

## 📊 Bericht-Format

Das `clone-report.json` File enthält:

```json
{
  "timestamp": "2025-10-10T12:00:00.000Z",
  "summary": {
    "totalDependencies": 2,
    "successful": 2,
    "failed": 0,
    "fontsDownloaded": 8
  },
  "dependencies": [
    {
      "url": "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&family=Inter:wght@300;400;500;600&display=swap",
      "type": "google-fonts",
      "htmlFile": "index.html",
      "localPath": "./assets/css/google-fonts-playfair-inter.css",
      "status": "success"
    }
  ],
  "files": {
    "fonts": ["playfair-display-regular-a1b2c3d4.woff2", "..."],
    "css": ["google-fonts-playfair-inter.css", "font-awesome.css"]
  }
}
```

## 🎨 Unterstützte CSS-Services

### ✅ Vollständig unterstützt

- **Google Fonts** - CSS + Font-Dateien
- **Font Awesome** - CSS + Icon-Fonts
- **Custom @font-face** - Alle Font-Formate

### 🔄 Geplante Unterstützung

- **Bootstrap CSS** - Framework-Dateien
- **Materialize CSS** - Material Design
- **Bulma CSS** - Modern CSS Framework
- **Custom CSS Libraries** - Generische Unterstützung

## 🔍 Browser-Analyse Features

### Live-Analyse im Browser

```javascript
// Starte Analyse
CSSAnalyzer.analyze();

// Output in Konsole:
// 📊 CSS Dependency Analysis Report
//   📄 External Stylesheets
//     GOOGLE-FONTS: https://fonts.googleapis.com/css2?family=...
//       ↳ Loaded: ✅
//       ↳ Size: 1234 bytes
//       ↳ Fonts: 4
//   🔤 Fonts
//     Playfair Display (400, normal)
//       ↳ URL: https://fonts.gstatic.com/s/playfairdisplay/v22/...
//       ↳ Format: woff2
//       ↳ Status: ✅ Loaded
```

### Export-Funktionen

```javascript
// JSON-Export für weitere Verarbeitung
const report = CSSAnalyzer.export();
console.log(report);

// Download-Commands generieren
const commands = CSSAnalyzer.downloadCommands();
commands.forEach((cmd) => console.log(cmd));
// Output:
// curl -o "external-css-0-google-fonts.css" "https://fonts.googleapis.com/..."
// curl -o "font-0-Playfair-Display.woff2" "https://fonts.gstatic.com/..."
```

## 📈 Performance-Vorteile

### Vor dem Klonen

- ❌ Externe DNS-Lookups (100-200ms)
- ❌ SSL-Handshakes zu CDNs
- ❌ Netzwerk-Latenz zu externen Servern
- ❌ Abhängigkeit von Drittanbieter-Verfügbarkeit
- ❌ GDPR-Bedenken bei Google Fonts

### Nach dem Klonen

- ✅ Alle Assets vom eigenen Server
- ✅ Reduzierte Ladezeiten (50-80% Verbesserung)
- ✅ Offline-Verfügbarkeit
- ✅ Vollständige Kontrolle über Caching
- ✅ GDPR-konform (keine externen Requests)
- ✅ Bessere Core Web Vitals Scores

## 🛠️ Erweiterte Verwendung

### Custom Processing

```javascript
class CustomCloner extends CSSDepencyCloner {
  async processCustomCSS(cssUrl) {
    // Custom logic für spezielle CSS-Services
    const content = await this.fetchCSS(cssUrl);
    // ... custom processing
    return localPath;
  }
}
```

### Workflow Integration

```bash
# In package.json scripts
{
  "scripts": {
    "clone-deps": "node css-dependency-cloner.js --verbose *.html",
    "build": "npm run clone-deps && npm run build-sass"
  }
}
```

### CI/CD Integration

```yaml
# GitHub Actions Beispiel
- name: Clone CSS Dependencies
  run: |
    node css-dependency-cloner.js --output-dir ./dist/assets *.html

- name: Deploy with local assets
  run: |
    # Deploy mit lokalisierten Assets
```

## 🔒 Sicherheit & Privacy

- **Keine externen Requests** nach dem Klonen
- **GDPR-konform** - keine Datenübertragung zu Google/CDNs
- **Content Security Policy** friendly
- **Subresource Integrity** möglich durch lokale Kontrolle

## 🐛 Troubleshooting

### Häufige Probleme

**Error: CORS policy blocks access**

```javascript
// Lösung: Script auf eigenem Server verwenden oder CORS-Headers setzen
```

**Error: Font files not downloading**

```javascript
// Prüfe User-Agent String und Timeout-Einstellungen
const cloner = new CSSDepencyCloner({
  userAgent: "Custom User Agent",
  timeout: 60000,
});
```

**Error: HTML backup creation failed**

```javascript
// Prüfe Schreibrechte im Verzeichnis
ls -la *.html
chmod 644 *.html
```

### Debug-Modus

```bash
# Aktiviere verbose logging
node css-dependency-cloner.js --verbose index.html

# Check Node.js Version (benötigt 14+)
node --version

# Check Permissions
ls -la css-dependency-cloner.js
```

## 📝 Lizenz

MIT License - Siehe LICENSE Datei für Details.

## 🤝 Contributing

1. Fork das Repository
2. Erstelle einen Feature Branch
3. Commit deine Änderungen
4. Push zum Branch
5. Erstelle einen Pull Request

## 📞 Support

- **Issues**: GitHub Issues für Bug Reports
- **Discussions**: GitHub Discussions für Fragen
- **Email**: [Deine E-Mail für Support]

---

**Made with ❤️ for better web performance**
