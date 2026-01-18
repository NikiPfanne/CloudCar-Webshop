const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

(async () => {
    try {
        const SQL = await initSqlJs();
        const dbPath = path.join(__dirname, '../../database/wellness.db');
        if (!fs.existsSync(dbPath)) {
            console.error('DB file not found:', dbPath);
            process.exit(2);
        }

        const buf = fs.readFileSync(dbPath);
        const db = new SQL.Database(new Uint8Array(buf));

        const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
        if (!tables || !tables[0] || !tables[0].values) {
            console.log('No user tables found in DB');
            process.exit(0);
        }

        console.log('Tables and row counts:');
        for (const row of tables[0].values) {
            const name = row[0];
            try {
                const res = db.exec(`SELECT COUNT(*) AS cnt FROM "${name}"`);
                const cnt = (res && res[0] && res[0].values && res[0].values[0]) ? res[0].values[0][0] : 0;
                console.log(` - ${name}: ${cnt}`);
            } catch (e) {
                console.log(` - ${name}: (count failed: ${e.message})`);
            }
        }
    } catch (e) {
        console.error('Error reading DB:', e && e.message ? e.message : e);
        process.exit(1);
    }
})();
