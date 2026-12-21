import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

test('local document lifecycle', async t => {
    const server = spawn(process.execPath, ['server.js'], {
        env: { ...process.env, PORT: '3197' }
    });

    t.after(() => server.kill());
    await once(server.stdout, 'data');

    const request = (path, method = 'GET', body) => fetch('http://127.0.0.1:3197' + path, {
        method, body, headers: { 'X-Documind': '1' }
    });

    assert.equal((await request('/')).status, 200);
    assert.equal((await request('/documents?name=x.exe', 'POST', 'bad')).status, 400);
    const upload = await request('/documents?name=test.txt', 'POST', 'Hours vary.\fPaid leave is 18 days.');
    const doc = await upload.json();

    assert.equal(doc.pages, 2);

    try {
        const response = await request('/questions?id=' + doc.id, 'POST', 'How many days of paid leave?');
        const reply = await response.json();

        assert.match(reply.text, /18/);
        assert.equal(reply.sources[0].page, 2);

        if (!doc.ai) {
            const unknown = await request('/questions?id=' + doc.id, 'POST', 'Astronomy?');
            assert.deepEqual((await unknown.json()).sources, []);
        }
    } finally {
        assert.equal((await request('/documents?id=' + doc.id, 'DELETE')).status, 200);
    }

    const library = await (await request('/documents')).json();
    assert(!library.documents.some(item => item.id === doc.id));
});
