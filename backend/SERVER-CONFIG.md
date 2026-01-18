# Server Konfiguration

## Server-Setup

Die Server-Konfiguration ist jetzt in `server-config.json` und unterstützt:

### IPv4/IPv6 Server Binding

```json
{
  "server": {
    "http": {
      "enabled": true,
      "port": 3001,
      "host": "0.0.0.0"
    },
    "https": {
      "enabled": false,
      "port": 3443,
      "host": "0.0.0.0"
    },
    "ipv6": {
      "enabled": false,
      "http_port": 3001,
      "https_port": 3443,
      "host": "::"
    },
    "bind_addresses": [
      {
        "type": "ipv4",
        "address": "127.0.0.1",
        "ports": { "http": 3001, "https": 3443 }
      }
    ]
  }
}
```

### SSL/TLS Konfiguration

```json
{
  "ssl": {
    "defaultDomain": "localhost",
    "strictSNI": false,
    "protocols": ["TLSv1.2", "TLSv1.3"],
    "ciphers": "ECDHE+AESGCM:ECDHE+CHACHA20:DHE+AESGCM:DHE+CHACHA20:!aNULL:!MD5:!DSS"
  }
}
```

## Zertifikat-Setup

Für jede Domain legst du die Zertifikate in folgender Struktur ab:

```
backend/certs/
├── localhost/
│   ├── cert.pem
│   └── key.pem
├── massage.de/
│   ├── cert.pem
│   └── key.pem
└── massage.com/
    ├── cert.pem
    └── key.pem
```

## Server-Modi

### Nur HTTP

```json
{
  "server": {
    "http": { "enabled": true, "port": 3001, "host": "0.0.0.0" },
    "https": { "enabled": false }
  }
}
```

### HTTP + HTTPS

```json
{
  "server": {
    "http": { "enabled": true, "port": 3001, "host": "0.0.0.0" },
    "https": { "enabled": true, "port": 3443, "host": "0.0.0.0" }
  }
}
```

### IPv6 Support

```json
{
  "server": {
    "ipv6": {
      "enabled": true,
      "http_port": 3001,
      "https_port": 3443,
      "host": "::"
    }
  }
}
```

### Mehrere Bind-Adressen

```json
{
  "server": {
    "bind_addresses": [
      {
        "type": "ipv4",
        "address": "127.0.0.1",
        "ports": { "http": 8080, "https": 8443 }
      },
      {
        "type": "ipv4",
        "address": "192.168.1.100",
        "ports": { "http": 3001, "https": 3443 }
      }
    ]
  }
}
```

## Self-Signed Zertifikat für localhost erstellen

```bash
# Im certs/localhost/ Ordner
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes -subj "/CN=localhost"
```

## Funktionen

- ✅ IPv4 und IPv6 Support
- ✅ Mehrere Bind-Adressen
- ✅ Flexible Port-Konfiguration
- ✅ SNI (Server Name Indication) Unterstützung
- ✅ TLS/SSL Sicherheitskonfiguration
- ✅ Graceful Error Handling
- ✅ HTTP + HTTPS parallel
- ✅ Erweiterte SSL-Optionen (Cipher Suites, Protokolle)

## Server-Ausgabe Beispiel

```
Server Config loaded:
  HTTP: ENABLED (0.0.0.0:3001)
  HTTPS: ENABLED (0.0.0.0:3443)
  IPv6: ENABLED
🌐 HTTP Server (IPv4) running on 0.0.0.0:3001
🌐 HTTP Server (IPv6) running on [::]:3001
🔒 HTTPS Server (IPv4) running on 0.0.0.0:3443
🔒 HTTPS Server (IPv6) running on [::]:3443
🌐 SSL enabled for domains: localhost, massage.de, massage.com
🔑 SNI (Server Name Indication) enabled
```
