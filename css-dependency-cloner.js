#!/usr/bin/env node

/**
 * CSS Dependency Cloner
 * Dieses Script analysiert HTML-Dateien nach externen CSS-Dependencies
 * und klont sie lokal für bessere Performance und Offline-Verfügbarkeit
 */

const fs = require('fs').promises;
const path = require('path');
const https = require('https');
const http = require('http');
const { URL } = require('url');

class CSSDepencyCloner {
    constructor(options = {}) {
        this.baseDir = options.baseDir || process.cwd();
        this.outputDir = options.outputDir || path.join(this.baseDir, 'assets');
        this.fontDir = path.join(this.outputDir, 'fonts');
        this.cssDir = path.join(this.outputDir, 'css');
        this.verbose = options.verbose || false;
        this.recursive = options.recursive !== false; // Default: true
        this.maxDepth = options.maxDepth || 5; // Maximale Rekursionstiefe
        this.userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

        // Tracking für heruntergeladene Dateien
        this.downloadedFiles = new Map();
        this.cssCache = new Map();
        this.processedUrls = new Set(); // Verhindert Duplikate
        this.dependencyTree = new Map(); // Speichert Dependency-Baum
    }

    log(message, level = 'info') {
        if (this.verbose || level === 'error') {
            const timestamp = new Date().toISOString();
            const colors = {
                info: '\x1b[36m',    // Cyan
                success: '\x1b[32m', // Green
                warning: '\x1b[33m', // Yellow
                error: '\x1b[31m',   // Red
                reset: '\x1b[0m'     // Reset
            };
            console.log(`${colors[level]}[${timestamp}] ${message}${colors.reset}`);
        }
    }

    async createDirectories() {
        await fs.mkdir(this.outputDir, { recursive: true });
        await fs.mkdir(this.fontDir, { recursive: true });
        await fs.mkdir(this.cssDir, { recursive: true });
        this.log('Output directories created');
    }

    async downloadFile(url, outputPath) {
        return new Promise((resolve, reject) => {
            const parsedUrl = new URL(url);
            const client = parsedUrl.protocol === 'https:' ? https : http;

            const request = client.get(url, {
                headers: {
                    'User-Agent': this.userAgent
                }
            }, (response) => {
                if (response.statusCode === 302 || response.statusCode === 301) {
                    // Handle redirects
                    return this.downloadFile(response.headers.location, outputPath)
                        .then(resolve)
                        .catch(reject);
                }

                if (response.statusCode !== 200) {
                    reject(new Error(`HTTP ${response.statusCode} for ${url}`));
                    return;
                }

                const file = require('fs').createWriteStream(outputPath);
                response.pipe(file);

                file.on('finish', () => {
                    file.close();
                    resolve(outputPath);
                });

                file.on('error', (err) => {
                    fs.unlink(outputPath).catch(() => { });
                    reject(err);
                });
            });

            request.on('error', reject);
            request.setTimeout(30000, () => {
                request.destroy();
                reject(new Error(`Timeout downloading ${url}`));
            });
        });
    }

    async fetchCSS(url) {
        if (this.cssCache.has(url)) {
            return this.cssCache.get(url);
        }

        return new Promise((resolve, reject) => {
            const parsedUrl = new URL(url);
            const client = parsedUrl.protocol === 'https:' ? https : http;

            const request = client.get(url, {
                headers: {
                    'User-Agent': this.userAgent
                }
            }, (response) => {
                if (response.statusCode === 302 || response.statusCode === 301) {
                    return this.fetchCSS(response.headers.location)
                        .then(resolve)
                        .catch(reject);
                }

                if (response.statusCode !== 200) {
                    reject(new Error(`HTTP ${response.statusCode} for ${url}`));
                    return;
                }

                let data = '';
                response.on('data', chunk => data += chunk);
                response.on('end', () => {
                    this.cssCache.set(url, data);
                    resolve(data);
                });
            });

            request.on('error', reject);
            request.setTimeout(30000, () => {
                request.destroy();
                reject(new Error(`Timeout fetching ${url}`));
            });
        });
    }

    extractFontUrls(cssContent) {
        const fontUrls = [];

        // Regex für @font-face URLs
        const fontFaceRegex = /@font-face\s*{[^}]*}/g;
        const urlRegex = /url\(['"]?([^'")]+)['"]?\)/g;

        const fontFaces = cssContent.match(fontFaceRegex) || [];

        fontFaces.forEach(fontFace => {
            let match;
            while ((match = urlRegex.exec(fontFace)) !== null) {
                const url = match[1];
                if (url.startsWith('http')) {
                    fontUrls.push(url);
                }
            }
        });

        return fontUrls;
    }

    extractCSSImports(cssContent, baseUrl) {
        const imports = [];

        // @import Regeln
        const importRegex = /@import\s+(?:url\()?['"]?([^'")]+)['"]?\)?[^;]*;/g;
        let match;

        while ((match = importRegex.exec(cssContent)) !== null) {
            const url = this.resolveURL(match[1], baseUrl);
            if (url.startsWith('http')) {
                imports.push(url);
            }
        }

        // URL() in anderen CSS-Regeln (außer @font-face)
        const urlRegex = /url\(['"]?([^'")]+)['"]?\)/g;
        const cssWithoutFontFaces = cssContent.replace(/@font-face\s*{[^}]*}/g, '');

        while ((match = urlRegex.exec(cssWithoutFontFaces)) !== null) {
            const url = this.resolveURL(match[1], baseUrl);
            if (url.startsWith('http') && (url.endsWith('.css') || url.includes('css'))) {
                imports.push(url);
            }
        }

        return [...new Set(imports)]; // Duplikate entfernen
    }

    resolveURL(url, baseUrl) {
        try {
            return new URL(url, baseUrl).href;
        } catch {
            return url;
        }
    } generateLocalFontCSS(originalCSS, baseUrl) {
        const fontUrls = this.extractFontUrls(originalCSS);
        let localCSS = originalCSS;

        fontUrls.forEach(fontUrl => {
            try {
                const parsedUrl = new URL(fontUrl);
                const filename = path.basename(parsedUrl.pathname) || 'font.woff2';
                const extension = path.extname(filename) || '.woff2';

                // Generiere einen eindeutigen lokalen Dateinamen
                const hash = require('crypto').createHash('md5').update(fontUrl).digest('hex').substring(0, 8);
                const localFilename = `${path.basename(filename, extension)}-${hash}${extension}`;
                const localPath = `../fonts/${localFilename}`;

                // Ersetze URL im CSS
                localCSS = localCSS.replace(fontUrl, localPath);

                // Merke dir die Datei zum Download
                this.downloadedFiles.set(fontUrl, {
                    localPath: path.join(this.fontDir, localFilename),
                    filename: localFilename
                });

            } catch (error) {
                this.log(`Error parsing font URL ${fontUrl}: ${error.message}`, 'warning');
            }
        });

        return localCSS;
    }

    async processCSSDependencies(cssContent, baseUrl, depth = 0) {
        if (!this.recursive || depth >= this.maxDepth) {
            return cssContent;
        }

        const imports = this.extractCSSImports(cssContent, baseUrl);
        let processedCSS = cssContent;

        for (const importUrl of imports) {
            if (!this.processedUrls.has(importUrl)) {
                this.processedUrls.add(importUrl);

                try {
                    this.log(`  ${'  '.repeat(depth)}↳ Processing nested CSS: ${importUrl}`, 'info');

                    const nestedCSS = await this.fetchCSS(importUrl);
                    const processedNestedCSS = await this.processCSSDependencies(nestedCSS, importUrl, depth + 1);
                    const localNestedCSS = this.generateLocalFontCSS(processedNestedCSS, importUrl);

                    // Speichere verschachtelte CSS-Datei
                    const nestedFilename = this.generateCSSFilename(importUrl, depth);
                    const nestedOutputPath = path.join(this.cssDir, nestedFilename);
                    await fs.writeFile(nestedOutputPath, localNestedCSS);

                    // Ersetze Import im Haupt-CSS mit lokalem Pfad
                    const localNestedPath = `./assets/css/${nestedFilename}`;
                    processedCSS = this.replaceUrlInCSS(processedCSS, importUrl, localNestedPath);

                    // Speichere in Dependency-Tree
                    if (!this.dependencyTree.has(baseUrl)) {
                        this.dependencyTree.set(baseUrl, []);
                    }
                    this.dependencyTree.get(baseUrl).push({
                        originalUrl: importUrl,
                        localPath: localNestedPath,
                        depth: depth + 1
                    });

                    this.log(`  ${'  '.repeat(depth)}✓ Nested CSS saved: ${nestedFilename}`, 'success');

                } catch (error) {
                    this.log(`  ${'  '.repeat(depth)}✗ Failed to process nested CSS ${importUrl}: ${error.message}`, 'error');
                }
            }
        }

        return processedCSS;
    }

    replaceUrlInCSS(cssContent, originalUrl, localPath) {
        // Ersetze @import-Regeln
        const importPatterns = [
            new RegExp(`@import\\s+url\\(['"]${this.escapeRegex(originalUrl)}['"]\\)`, 'g'),
            new RegExp(`@import\\s+['"]${this.escapeRegex(originalUrl)}['"]`, 'g'),
            new RegExp(`@import\\s+url\\(${this.escapeRegex(originalUrl)}\\)`, 'g')
        ];

        let updatedCSS = cssContent;
        importPatterns.forEach(pattern => {
            updatedCSS = updatedCSS.replace(pattern, `@import '${localPath}'`);
        });

        // Ersetze normale URL-Referenzen
        const urlPattern = new RegExp(`url\\(['"]?${this.escapeRegex(originalUrl)}['"]?\\)`, 'g');
        updatedCSS = updatedCSS.replace(urlPattern, `url('${localPath}')`);

        return updatedCSS;
    }

    escapeRegex(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    async updateAllCSSFiles() {
        this.log('Updating URLs in cloned CSS files...', 'info');

        // Gehe durch alle CSS-Dateien im Ausgabe-Verzeichnis
        const cssFiles = await fs.readdir(this.cssDir);

        for (const cssFile of cssFiles) {
            if (cssFile.endsWith('.css')) {
                const cssPath = path.join(this.cssDir, cssFile);
                let cssContent = await fs.readFile(cssPath, 'utf-8');
                let updated = false;

                // Ersetze alle URLs in der URL-Mapping-Tabelle
                for (const [originalUrl, localPath] of this.urlMappings) {
                    const updatedContent = this.replaceUrlInCSS(cssContent, originalUrl, localPath);
                    if (updatedContent !== cssContent) {
                        cssContent = updatedContent;
                        updated = true;
                        this.log(`  ↳ Updated URLs in ${cssFile}: ${originalUrl} → ${localPath}`, 'info');
                    }
                }

                // Ersetze auch URLs zu anderen geklonten CSS-Dateien
                for (const [originalUrl, localPath] of this.urlMappings) {
                    const importPattern = new RegExp(`@import\\s+['"]${this.escapeRegex(originalUrl)}['"]`, 'g');
                    if (importPattern.test(cssContent)) {
                        cssContent = cssContent.replace(importPattern, `@import '${localPath}'`);
                        updated = true;
                        this.log(`  ↳ Updated @import in ${cssFile}: ${originalUrl} → ${localPath}`, 'info');
                    }
                }

                // Speichere aktualisierte CSS-Datei
                if (updated) {
                    await fs.writeFile(cssPath, cssContent);
                    this.log(`✓ Updated CSS file: ${cssFile}`, 'success');
                }
            }
        }

        // Jetzt auch relative URLs in allen CSS-Dateien ersetzen
        await this.replaceRelativeUrlsInCSS();
    }

    async replaceRelativeUrlsInCSS() {
        this.log('Replacing relative URLs in cloned CSS files...', 'info');

        const cssFiles = await fs.readdir(this.cssDir);

        for (const cssFile of cssFiles) {
            if (cssFile.endsWith('.css')) {
                const cssPath = path.join(this.cssDir, cssFile);
                let cssContent = await fs.readFile(cssPath, 'utf-8');
                let updated = false;

                // Ersetze relative Font-URLs (wie ../webfonts/) durch lokale Pfade
                const relativeUrlRegex = /url\(['"]?\.\.\/[^'")]+['"]?\)/g;
                const matches = cssContent.match(relativeUrlRegex);

                if (matches) {
                    matches.forEach(match => {
                        // Extrahiere den relativen Pfad
                        const urlMatch = match.match(/url\(['"]?(\.\.\/[^'")]+)['"]?\)/);
                        if (urlMatch) {
                            const relativePath = urlMatch[1];
                            // Ersetze durch lokalen Pfad
                            const localPath = relativePath.replace('../webfonts/', '../fonts/');
                            const newUrl = match.replace(relativePath, localPath);

                            cssContent = cssContent.replace(match, newUrl);
                            updated = true;
                            this.log(`  ↳ Replaced relative URL in ${cssFile}: ${relativePath} → ${localPath}`, 'info');
                        }
                    });
                }

                // Speichere aktualisierte CSS-Datei
                if (updated) {
                    await fs.writeFile(cssPath, cssContent);
                    this.log(`✓ Updated relative URLs in CSS file: ${cssFile}`, 'success');
                }
            }
        }
    }

    generateCSSFilename(url, depth = 0) {
        try {
            const parsedUrl = new URL(url);
            let filename = path.basename(parsedUrl.pathname) || 'styles.css';

            if (!filename.endsWith('.css')) {
                filename += '.css';
            }

            const hash = require('crypto').createHash('md5').update(url).digest('hex').substring(0, 6);
            const nameWithoutExt = path.basename(filename, '.css');

            return depth > 0
                ? `${nameWithoutExt}-nested-${depth}-${hash}.css`
                : `${nameWithoutExt}-${hash}.css`;

        } catch (error) {
            const hash = require('crypto').createHash('md5').update(url).digest('hex').substring(0, 6);
            return depth > 0
                ? `nested-${depth}-${hash}.css`
                : `external-${hash}.css`;
        }
    }

    async processGoogleFonts(fontUrl) {
        this.log(`Processing Google Fonts: ${fontUrl}`);

        try {
            const cssContent = await this.fetchCSS(fontUrl);

            // Rekursive Verarbeitung von verschachtelten Dependencies
            const processedCSS = await this.processCSSDependencies(cssContent, fontUrl);
            const localCSS = this.generateLocalFontCSS(processedCSS, fontUrl);

            // Generiere Dateinamen basierend auf Font-Familien
            const familyMatch = fontUrl.match(/family=([^&]+)/);
            let filename = 'google-fonts.css';

            if (familyMatch) {
                const families = decodeURIComponent(familyMatch[1])
                    .split('|')[0]
                    .split(':')[0]
                    .toLowerCase()
                    .replace(/[^a-z0-9]/g, '-');
                filename = `google-fonts-${families}.css`;
            }

            const outputPath = path.join(this.cssDir, filename);
            await fs.writeFile(outputPath, localCSS);

            this.log(`✓ Google Fonts CSS saved to: ${filename}`, 'success');
            return `./assets/css/${filename}`;

        } catch (error) {
            this.log(`Error processing Google Fonts: ${error.message}`, 'error');
            return null;
        }
    }

    async processFontAwesome(fontUrl) {
        this.log(`Processing Font Awesome: ${fontUrl}`);

        try {
            const cssContent = await this.fetchCSS(fontUrl);

            // Rekursive Verarbeitung von verschachtelten Dependencies
            const processedCSS = await this.processCSSDependencies(cssContent, fontUrl);
            const localCSS = this.generateLocalFontCSS(processedCSS, fontUrl);

            const filename = 'font-awesome.css';
            const outputPath = path.join(this.cssDir, filename);
            await fs.writeFile(outputPath, localCSS);

            // Font Awesome Font-Dateien automatisch herunterladen
            await this.downloadFontAwesomeFonts(fontUrl);

            this.log(`✓ Font Awesome CSS saved to: ${filename}`, 'success');
            return `./assets/css/${filename}`;

        } catch (error) {
            this.log(`Error processing Font Awesome: ${error.message}`, 'error');
            return null;
        }
    }

    async downloadFontAwesomeFonts(baseUrl) {
        // Font Awesome Font-Dateien, die standardmäßig benötigt werden
        const fontFiles = [
            'fa-brands-400.woff2',
            'fa-brands-400.ttf',
            'fa-regular-400.woff2',
            'fa-regular-400.ttf',
            'fa-solid-900.woff2',
            'fa-solid-900.ttf',
            'fa-v4compatibility.woff2',
            'fa-v4compatibility.ttf'
        ];

        const baseUrlParsed = new URL(baseUrl);
        const fontBaseUrl = `${baseUrlParsed.protocol}//${baseUrlParsed.host}/ajax/libs/font-awesome/6.4.0/webfonts/`;

        for (const fontFile of fontFiles) {
            try {
                const fontUrl = fontBaseUrl + fontFile;
                const outputPath = path.join(this.fontDir, fontFile);

                // Prüfe ob Datei bereits existiert
                const exists = await fs.access(outputPath).then(() => true).catch(() => false);
                if (!exists) {
                    await this.downloadFile(fontUrl, outputPath);
                    this.log(`✓ Downloaded Font Awesome font: ${fontFile}`, 'success');
                }
            } catch (error) {
                this.log(`✗ Failed to download Font Awesome font ${fontFile}: ${error.message}`, 'warning');
            }
        }
    }

    async processBootstrap(cssUrl) {
        this.log(`Processing Bootstrap CSS: ${cssUrl}`);

        try {
            const cssContent = await this.fetchCSS(cssUrl);

            // Rekursive Verarbeitung von verschachtelten Dependencies
            const processedCSS = await this.processCSSDependencies(cssContent, cssUrl);
            const localCSS = this.generateLocalFontCSS(processedCSS, cssUrl);

            const filename = 'bootstrap.css';
            const outputPath = path.join(this.cssDir, filename);
            await fs.writeFile(outputPath, localCSS);

            this.log(`✓ Bootstrap CSS saved to: ${filename}`, 'success');
            return `./assets/css/${filename}`;

        } catch (error) {
            this.log(`Error processing Bootstrap CSS: ${error.message}`, 'error');
            return null;
        }
    }

    async processGenericCSS(cssUrl) {
        this.log(`Processing Generic CSS: ${cssUrl}`);

        try {
            const cssContent = await this.fetchCSS(cssUrl);

            // Rekursive Verarbeitung von verschachtelten Dependencies
            const processedCSS = await this.processCSSDependencies(cssContent, cssUrl);
            const localCSS = this.generateLocalFontCSS(processedCSS, cssUrl);

            // Generiere Dateinamen basierend auf URL
            const filename = this.generateCSSFilename(cssUrl);
            const outputPath = path.join(this.cssDir, filename);
            await fs.writeFile(outputPath, localCSS);

            this.log(`✓ Generic CSS saved to: ${filename}`, 'success');
            return `./assets/css/${filename}`;

        } catch (error) {
            this.log(`Error processing Generic CSS: ${error.message}`, 'error');
            return null;
        }
    }

    async downloadFonts() {
        this.log(`Downloading ${this.downloadedFiles.size} font files...`);

        const downloadPromises = Array.from(this.downloadedFiles.entries()).map(
            async ([url, fileInfo]) => {
                try {
                    await this.downloadFile(url, fileInfo.localPath);
                    this.log(`✓ Downloaded: ${fileInfo.filename}`, 'success');
                } catch (error) {
                    this.log(`✗ Failed to download ${fileInfo.filename}: ${error.message}`, 'error');
                }
            }
        );

        await Promise.all(downloadPromises);
    }

    async analyzeHTML(htmlPath) {
        this.log(`Analyzing HTML file: ${htmlPath}`);

        try {
            const content = await fs.readFile(htmlPath, 'utf-8');
            const dependencies = [];

            // Regex für externe CSS Links
            const linkRegex = /<link[^>]*href=["']([^"']+)["'][^>]*>/g;
            let match;

            while ((match = linkRegex.exec(content)) !== null) {
                const href = match[1];
                const fullMatch = match[0];

                // Prüfe ob es sich um ein Stylesheet handelt
                if (fullMatch.includes('stylesheet')) {
                    if (href.startsWith('http')) {
                        dependencies.push({
                            url: href,
                            type: this.detectDependencyType(href),
                            originalTag: fullMatch
                        });
                    } else if ((href.startsWith('./') || !href.includes('/')) && !href.startsWith('./assets/css/')) {
                        // Lokale CSS-Datei - analysiere sie auf @import-Regeln
                        // ABER ignoriere bereits geklonte CSS-Dateien im assets/css/ Ordner
                        await this.analyzeLocalCSS(href, htmlPath, dependencies);
                    }
                }
            }

            // Analysiere <style>-Tags auf @import-Regeln
            const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/g;
            let styleMatch;

            while ((styleMatch = styleRegex.exec(content)) !== null) {
                const cssContent = styleMatch[1];
                const imports = this.extractCSSImports(cssContent, path.dirname(htmlPath));

                for (const importUrl of imports) {
                    if (importUrl.startsWith('http')) {
                        dependencies.push({
                            url: importUrl,
                            type: this.detectDependencyType(importUrl),
                            originalTag: `@import '${importUrl}'`
                        });
                    }
                }
            }

            return dependencies;

        } catch (error) {
            this.log(`Error reading HTML file ${htmlPath}: ${error.message}`, 'error');
            return [];
        }
    }

    async analyzeLocalCSS(cssPath, htmlPath, dependencies) {
        try {
            // Wenn der Pfad mit ./assets/ beginnt, suche relativ zum Projektroot
            let fullCssPath;
            if (cssPath.startsWith('./assets/')) {
                fullCssPath = path.resolve(this.baseDir, cssPath.substring(2)); // Entferne './'
            } else {
                fullCssPath = path.resolve(path.dirname(htmlPath), cssPath);
            }

            const cssContent = await fs.readFile(fullCssPath, 'utf-8');

            const imports = this.extractCSSImports(cssContent, path.dirname(fullCssPath));

            for (const importUrl of imports) {
                if (importUrl.startsWith('http')) {
                    dependencies.push({
                        url: importUrl,
                        type: this.detectDependencyType(importUrl),
                        originalTag: `@import '${importUrl}'`
                    });
                }
            }

        } catch (error) {
            this.log(`Warning: Could not analyze local CSS file ${cssPath}: ${error.message}`, 'warning');
        }
    }

    detectDependencyType(url) {
        if (url.includes('fonts.googleapis.com')) {
            return 'google-fonts';
        } else if (url.includes('font-awesome') || url.includes('fontawesome')) {
            return 'font-awesome';
        } else if (url.includes('bootstrap')) {
            return 'bootstrap';
        }
        return 'generic';
    }

    async updateHTMLFile(htmlPath, replacements) {
        this.log(`Updating HTML file: ${htmlPath}`);

        try {
            let content = await fs.readFile(htmlPath, 'utf-8');
            let updatedContent = content;

            replacements.forEach(replacement => {
                if (replacement.localPath) {
                    const newTag = replacement.originalTag.replace(
                        replacement.url,
                        replacement.localPath
                    );
                    updatedContent = updatedContent.replace(replacement.originalTag, newTag);
                    this.log(`  ↳ Replaced: ${replacement.url} → ${replacement.localPath}`);
                }
            });

            // Backup erstellen
            const backupPath = htmlPath + '.backup';
            await fs.copyFile(htmlPath, backupPath);

            // Aktualisierte Datei schreiben
            await fs.writeFile(htmlPath, updatedContent);
            this.log(`✓ HTML file updated (backup: ${path.basename(backupPath)})`, 'success');

        } catch (error) {
            this.log(`Error updating HTML file: ${error.message}`, 'error');
        }
    }

    async cloneDependencies(htmlFiles) {
        await this.createDirectories();

        const allDependencies = [];
        const urlToHtmlFiles = new Map(); // Verfolgt welche HTML-Dateien welche URLs verwenden
        this.urlMappings = new Map(); // Zentrale URL-Mapping-Tabelle

        // Analysiere alle HTML Dateien
        for (const htmlFile of htmlFiles) {
            const dependencies = await this.analyzeHTML(htmlFile);
            dependencies.forEach(dep => {
                dep.htmlFile = htmlFile;
                allDependencies.push(dep);

                // Verfolge URL → HTML-Datei Zuordnung
                if (!urlToHtmlFiles.has(dep.url)) {
                    urlToHtmlFiles.set(dep.url, []);
                }
                urlToHtmlFiles.get(dep.url).push(htmlFile);
            });
        }

        if (allDependencies.length === 0) {
            this.log('No external CSS dependencies found.', 'warning');
            return;
        }

        this.log(`Found ${allDependencies.length} external CSS dependencies`);

        // Dedupliciere Dependencies basierend auf URL
        const uniqueDependencies = [];
        const processedUrls = new Set();

        for (const dep of allDependencies) {
            if (!processedUrls.has(dep.url)) {
                processedUrls.add(dep.url);
                // Erweitere Dependency um alle HTML-Dateien, die diese URL verwenden
                dep.htmlFiles = urlToHtmlFiles.get(dep.url);
                uniqueDependencies.push(dep);
            }
        }

        this.log(`Processing ${uniqueDependencies.length} unique dependencies`);

        // Verarbeite Dependencies nach Typ
        const processedDeps = [];

        for (const dep of uniqueDependencies) {
            let localPath = null;

            switch (dep.type) {
                case 'google-fonts':
                    localPath = await this.processGoogleFonts(dep.url);
                    break;
                case 'font-awesome':
                    localPath = await this.processFontAwesome(dep.url);
                    break;
                case 'bootstrap':
                    localPath = await this.processBootstrap(dep.url);
                    break;
                case 'generic':
                    localPath = await this.processGenericCSS(dep.url);
                    break;
                default:
                    this.log(`Unsupported dependency type: ${dep.type} (${dep.url})`, 'warning');
            }

            // Erstelle processedDep für jede HTML-Datei, die diese URL verwendet
            for (const htmlFile of dep.htmlFiles) {
                processedDeps.push({
                    ...dep,
                    htmlFile: htmlFile,
                    localPath: localPath
                });
            }

            // Füge URL-Mapping hinzu
            if (localPath) {
                this.urlMappings.set(dep.url, localPath);
            }
        }        // Lade alle Font-Dateien herunter
        if (this.downloadedFiles.size > 0) {
            await this.downloadFonts();
        }

        // WICHTIG: Ersetze URLs in allen geklonten CSS-Dateien
        await this.updateAllCSSFiles();

        // Aktualisiere HTML-Dateien
        const htmlUpdates = new Map();

        processedDeps.forEach(dep => {
            if (!htmlUpdates.has(dep.htmlFile)) {
                htmlUpdates.set(dep.htmlFile, []);
            }
            htmlUpdates.get(dep.htmlFile).push(dep);
        });

        for (const [htmlFile, replacements] of htmlUpdates) {
            await this.updateHTMLFile(htmlFile, replacements);
        }

        // Erstelle Übersichtsbericht
        await this.generateReport(allDependencies, processedDeps);
    }

    async generateReport(originalDeps, processedDeps) {
        const report = {
            timestamp: new Date().toISOString(),
            summary: {
                totalDependencies: originalDeps.length,
                successful: processedDeps.filter(d => d.localPath).length,
                failed: processedDeps.filter(d => !d.localPath).length,
                fontsDownloaded: this.downloadedFiles.size,
                recursiveProcessing: this.recursive,
                maxDepth: this.maxDepth,
                processedUrls: this.processedUrls.size
            },
            dependencies: processedDeps.map(dep => ({
                url: dep.url,
                type: dep.type,
                htmlFile: dep.htmlFile,
                localPath: dep.localPath,
                status: dep.localPath ? 'success' : 'failed'
            })),
            dependencyTree: this.recursive ? Object.fromEntries(this.dependencyTree) : null,
            files: {
                fonts: Array.from(this.downloadedFiles.values()).map(f => f.filename),
                css: []
            }
        };

        const reportPath = path.join(this.outputDir, 'clone-report.json');
        await fs.writeFile(reportPath, JSON.stringify(report, null, 2));

        this.log(`\\n📊 Clone Report:`, 'info');
        this.log(`   Total Dependencies: ${report.summary.totalDependencies}`, 'info');
        this.log(`   Successfully Cloned: ${report.summary.successful}`, 'success');
        this.log(`   Failed: ${report.summary.failed}`, 'error');
        this.log(`   Font Files Downloaded: ${report.summary.fontsDownloaded}`, 'info');
        this.log(`   Recursive Processing: ${this.recursive ? 'Enabled' : 'Disabled'}`, 'info');

        if (this.recursive) {
            this.log(`   Max Depth: ${this.maxDepth}`, 'info');
            this.log(`   Total Processed URLs: ${this.processedUrls.size}`, 'info');

            if (this.dependencyTree.size > 0) {
                this.log(`\\n🌳 Dependency Tree:`, 'info');
                for (const [baseUrl, dependencies] of this.dependencyTree) {
                    this.log(`   ${baseUrl}:`, 'info');
                    dependencies.forEach(dep => {
                        this.log(`   ${'  '.repeat(dep.depth)}↳ ${dep.originalUrl} → ${dep.localPath}`, 'info');
                    });
                }
            }
        }

        this.log(`   Report saved to: clone-report.json`, 'info');
    }
}

// CLI Interface
async function main() {
    const args = process.argv.slice(2);

    if (args.length === 0 || args.includes('--help')) {
        console.log(`
CSS Dependency Cloner

Usage: node css-dependency-cloner.js [options] <html-files>

Options:
  --help          Show this help message
  --verbose       Enable verbose logging
  --output-dir    Specify output directory (default: ./assets)

Examples:
  node css-dependency-cloner.js index.html
  node css-dependency-cloner.js --verbose --output-dir ./local-assets *.html
  node css-dependency-cloner.js index.html service.html
        `);
        return;
    }

    const options = {
        verbose: args.includes('--verbose'),
        recursive: args.includes('--recursive'),
        maxDepth: args.includes('--max-depth')
            ? parseInt(args[args.indexOf('--max-depth') + 1]) || 3
            : 3,
        outputDir: args.includes('--output-dir')
            ? args[args.indexOf('--output-dir') + 1]
            : undefined
    };

    const htmlFiles = args.filter(arg =>
        !arg.startsWith('--') &&
        arg !== options.outputDir &&
        arg !== options.maxDepth.toString()
    );

    if (htmlFiles.length === 0) {
        console.error('Error: No HTML files specified');
        process.exit(1);
    }

    const cloner = new CSSDepencyCloner(options);

    try {
        await cloner.cloneDependencies(htmlFiles);
        console.log('\\n✅ CSS dependency cloning completed successfully!');
    } catch (error) {
        console.error('\\n❌ Error during cloning:', error.message);
        process.exit(1);
    }
}

// Exportiere die Klasse für modulare Verwendung
module.exports = CSSDepencyCloner;

// Führe das Script aus, wenn es direkt aufgerufen wird
if (require.main === module) {
    main().catch(console.error);
}