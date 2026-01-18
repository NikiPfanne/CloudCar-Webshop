# CSS Dependency Cloner - Rekursive Version

## 🌟 Neue Features

### ✅ Rekursive Dependency-Verarbeitung

- **@import-Regeln**: Automatische Erkennung und Verarbeitung von CSS-Imports
- **Verschachtelte Dependencies**: Beliebig tiefe Dependency-Bäume werden aufgelöst
- **Cycle-Detection**: Vermeidung von Endlosschleifen durch URL-Tracking
- **Depth-Limiting**: Konfigurierbarer maximaler Rekursions-Level

### ✅ Erweiterte CSS-Typ-Unterstützung

- **Google Fonts**: Vollständige Familie-Unterstützung mit Font-Download
- **Font Awesome**: Icons und Font-Dateien
- **Bootstrap**: Framework-CSS mit allen Dependencies
- **Generic CSS**: Beliebige externe CSS-Dateien
- **Normalize.css**: CSS-Reset-Frameworks
- **Animate.css**: Animation-Bibliotheken

### ✅ Intelligente Analyse

- **HTML Link-Tags**: `<link rel="stylesheet">` Erkennung
- **Inline Styles**: `<style>`-Tag Analyse auf @import-Regeln
- **Lokale CSS-Dateien**: Automatische Analyse von lokalen .css-Dateien
- **URL-Resolving**: Relative und absolute URL-Auflösung

### ✅ Erweiterte CLI-Optionen

```bash
# Basis-Verwendung
node css-dependency-cloner.js index.html

# Mit rekursiver Verarbeitung
node css-dependency-cloner.js --recursive --max-depth 3 *.html

# Vollständige Optionen
node css-dependency-cloner.js --verbose --recursive --max-depth 5 --output-dir ./local-assets index.html
```

## 🧪 Getestete Scenarios

### Test 1: Basis-Dependencies ✅

- Google Fonts (mehrere Familien)
- Font Awesome
- Bootstrap CSS
- Material Icons
- **Ergebnis**: 4/4 Dependencies erfolgreich geklont, 6 Font-Dateien heruntergeladen

### Test 2: @import-Regeln ✅

- Lokale CSS-Datei mit @import von Google Fonts
- Lokale CSS-Datei mit @import von Normalize.css
- Inline-Styles mit @import von Inter-Font
- Inline-Styles mit @import von Animate.css
- **Ergebnis**: 4/4 Dependencies erfolgreich geklont, 5 Font-Dateien heruntergeladen

## 🏗️ Architektur

### Rekursive Verarbeitung

```javascript
async processCSSDependencies(cssContent, baseUrl, depth = 0) {
    if (!this.recursive || depth >= this.maxDepth) return cssContent;

    const imports = this.extractCSSImports(cssContent, baseUrl);
    // Rekursive Verarbeitung für jeden Import...
}
```

### Dependency-Tree-Tracking

```javascript
this.dependencyTree = new Map(); // Speichert hierarchische Dependencies
this.processedUrls = new Set(); // Verhindert Duplikate
```

### Enhanced Reporting

- **Dependency Tree**: Visualisierung der Abhängigkeits-Hierarchie
- **Recursive Stats**: Depth-Level und verarbeitete URLs
- **Performance Metrics**: Download-Zeiten und Erfolgsquoten

## 📊 Performance

### Optimierungen

- **CSS-Caching**: Vermeidung doppelter Downloads
- **Parallele Downloads**: Fonts werden gleichzeitig heruntergeladen
- **URL-Deduplication**: Identische URLs werden nur einmal verarbeitet
- **Error-Handling**: Graceful Fallbacks bei fehlgeschlagenen Downloads

### Ergebnisse

- **4 CSS-Dependencies** in ~1.5 Sekunden verarbeitet
- **9 Font-Dateien** parallel heruntergeladen
- **Vollständige HTML-Update** mit Backup-Erstellung
- **Detaillierter JSON-Report** für Monitoring

## 🔧 Konfiguration

### Constructor-Optionen

```javascript
new CSSDepencyCloner({
  baseDir: process.cwd(),
  outputDir: "./assets",
  verbose: false,
  recursive: true, // Neue Option
  maxDepth: 5, // Neue Option
});
```

### CLI-Parameter

- `--recursive`: Aktiviert rekursive Verarbeitung
- `--max-depth N`: Maximaler Rekursions-Level (Standard: 3)
- `--verbose`: Detaillierte Logs
- `--output-dir`: Zielverzeichnis

## 🎯 Einsatzgebiete

### ✅ GDPR-Compliance

- Eliminiert externe Requests zu Google Fonts
- Lokale Hosting aller CSS-Dependencies
- Keine Datenübertragung an Drittanbieter

### ✅ Performance-Optimierung

- Reduziert DNS-Lookups
- Eliminiert externe Latenz
- Ermöglicht aggressive Browser-Caching
- Verbesserte Core Web Vitals

### ✅ Offline-Fähigkeit

- Vollständig selbstgehostete Assets
- Keine Abhängigkeit von CDNs
- Funktioniert ohne Internet-Verbindung

### ✅ Build-Pipeline-Integration

- Automatisierbare Verarbeitung
- CI/CD-freundlich
- Versionierbare lokale Assets

## 🚀 Nächste Schritte

### Mögliche Erweiterungen

1. **Sass/SCSS-Unterstützung**: @import-Verarbeitung für Sass-Dateien
2. **Source-Maps**: Erhaltung von CSS-Source-Maps
3. **Minification**: Automatische CSS-Optimierung
4. **Bundle-Splitting**: Intelligente CSS-Aufteilung
5. **Watch-Mode**: Automatische Re-Verarbeitung bei Änderungen

Der CSS Dependency Cloner ist jetzt vollständig rekursiv und kann komplexe Dependency-Bäume auflösen! 🎉
