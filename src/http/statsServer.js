const http = require('http');
const { INFO, ERROR } = require('../emojis');
const { db } = require('../database/database');

function startStatsServer() {
    const port = Number(process.env.STATS_PORT) || 8788;
    const host = process.env.STATS_HOST || '0.0.0.0';

    const server = http.createServer((req, res) => {
        const route = (req.url || '/').split('?')[0];
        if (route !== '/stats') {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Not found' }));
            return;
        }
        if (req.method !== 'GET') {
            res.writeHead(405, { 'Content-Type': 'application/json', 'Allow': 'GET' });
            res.end(JSON.stringify({ error: 'Method not allowed' }));
            return;
        }
        try {
            const profileCount = db.prepare('SELECT COUNT(*) AS c FROM profiles').get().c;
            const skullboardCount = db.prepare('SELECT COUNT(*) AS c FROM skullboard').get().c;
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ profileCount, skullboardCount }));
        } catch (err) {
            console.error(`${ERROR} Stats endpoint error:`, err);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Stats unavailable' }));
        }
    });

    server.listen(port, host, () => {
        console.log(`${INFO} Stats endpoint listening on http://${host}:${port}/stats`);
    });

    return server;
}

module.exports = { startStatsServer };
