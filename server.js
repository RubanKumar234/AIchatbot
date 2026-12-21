import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { handle } from './controllers/document.js';
import { hosted, withSession } from './models/cloud.js';

const assets = new Map([
    ['/', ['index.html', 'text/html']],
    ['/app.js', ['app.js', 'text/javascript']],
    ['/style.css', ['style.css', 'text/css']],
    ['/sample.txt', ['sample.txt', 'text/plain']]
]);

const address = '127.0.0.1:' + (process.env.PORT || 3100);

createServer(async (request, response) => {
    response.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'");
    response.setHeader('Cache-Control', 'no-store');

    try {
        const url = new URL(request.url, 'http://' + address);

        if ((!hosted && request.headers.host !== address) ||
            (request.method !== 'GET' && request.headers['x-documind'] !== '1')) {
            response.writeHead(403).end();
            return;
        }

        if (assets.has(url.pathname)) {
            const [name, type] = assets.get(url.pathname);
            let body = await readFile('views/' + name);
            if (hosted && name === 'index.html') {
                body = body.toString().replace('<body>', '<body data-hosted>')
                    .replace('Files stay on this device. Check answers against the source passages.',
                        'Public demo · Render and Google Gemini process your text and questions. Use fictional data only. Files expire after inactivity.');
            }
            response.writeHead(200, { 'Content-Type': type + '; charset=utf-8' }).end(body);
            return;
        }

        const result = await withSession(request, response, () => handle(request, url));
        response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result));
    } catch (error) {
        const message = error.code ? 'File or dependency unavailable. Check setup.' : error.message;
        response.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ message }));
    }
}).listen(Number(address.split(':')[1]), hosted ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(hosted ? 'DocuMind cloud demo ready' : 'DocuMind is running at http://' + address);
});
