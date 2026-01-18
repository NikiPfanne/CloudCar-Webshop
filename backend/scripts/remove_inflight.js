const fs = require('fs');
const path = require('path');

const inflightPath = path.join(__dirname, '..', 'node_modules', 'inflight');

try {
    if (fs.existsSync(inflightPath)) {
        console.log('Removing inflight at', inflightPath);
        const rimraf = require('rimraf');
        rimraf.sync(inflightPath);
        console.log('inflight removed');
    } else {
        console.log('inflight not present');
    }
} catch (err) {
    console.warn('Could not remove inflight:', err.message);
}
