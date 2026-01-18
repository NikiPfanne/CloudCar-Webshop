const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

function toCSV(rows) {
    if (!rows || rows.length === 0) return '';
    const keys = Object.keys(rows[0]);
    const esc = v => {
        if (v === null || v === undefined) return '';
        const s = String(v).replace(/"/g, '""');
        return '"' + s + '"';
    };
    const lines = [keys.map(k => '"' + k + '"').join(',')];
    for (const r of rows) {
        lines.push(keys.map(k => esc(r[k])).join(','));
    }
    return lines.join('\n');
}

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

        const tablesRes = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
        const result = {};
        if (!tablesRes || !tablesRes[0] || !tablesRes[0].values) {
            console.log('No tables found');
            fs.writeFileSync(path.join(__dirname, '../../database/readable_dump.json'), JSON.stringify(result, null, 2));
            process.exit(0);
        }

        for (const row of tablesRes[0].values) {
            const name = row[0];
            const q = db.exec(`SELECT * FROM "${name}"`);
            const rows = [];
            if (q && q[0]) {
                const cols = q[0].columns;
                for (const vals of q[0].values) {
                    const obj = {};
                    for (let i = 0; i < cols.length; i++) obj[cols[i]] = vals[i];
                    rows.push(obj);
                }
            }
            result[name] = rows;

            // write CSV per table
            const csv = toCSV(rows);
            fs.writeFileSync(path.join(__dirname, `../../database/readable_${name}.csv`), csv, 'utf8');
        }

        // write JSON dump
        fs.writeFileSync(path.join(__dirname, '../../database/readable_dump.json'), JSON.stringify(result, null, 2), 'utf8');

        console.log('Dump written:');
        console.log(' - database/readable_dump.json');
        for (const t of Object.keys(result)) console.log(` - database/readable_${t}.csv`);
    } catch (e) {
        console.error('Error dumping DB:', e && e.message ? e.message : e);
        process.exit(1);
    }
})();
