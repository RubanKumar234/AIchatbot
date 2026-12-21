import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DOCUMIND_CLOUD = '1';
process.env.GEMINI_API_KEY = 'test-only';

const { withSession } = await import('../models/cloud.js');
const documents = await import('../models/document.js');

test('generator switches models on 503 and reports an outage if both fail', async t => {
    const { gemini } = await import('../models/cloud.js');
    const urls = [];
    t.mock.method(globalThis, 'fetch', async url => {
        urls.push(url);
        if (urls.length === 2) {
            return Response.json({ candidates: [{ content: { parts: [{ text: 'Blue' }] } }] });
        }
        return new Response(null, { status: 503 });
    });

    const input = { system: 'Answer', prompt: 'Colour?' };
    assert.equal((await gemini('generate', input)).response, 'Blue');
    assert.notEqual(urls[0], urls[1]);
    assert.equal((await gemini('generate', input)).unavailable, true);
});

function visitor() {
    const headers = {};
    const response = {
        setHeader(name, value) {
            assert.equal(name, 'Set-Cookie');
            headers.cookie = value.split(';')[0];
        }
    };

    return task => withSession({ headers }, response, task);
}

test('hosted visitors cannot list, query or delete another visitor’s files', async t => {
    if (!(await documents.ready())) return t.skip('Needs the Python environment');

    t.mock.method(globalThis, 'fetch', async (url, options) => {
        const body = JSON.parse(options.body);
        assert.equal(options.headers['x-goog-api-key'], 'test-only');
        if (url.endsWith(':batchEmbedContents')) {
            return Response.json({ embeddings: body.requests.map(() => ({ values: [1, 0] })) });
        }

        assert.match(body.contents[0].parts[0].text, /blue chairs/);
        return Response.json({ candidates: [{ content: { parts: [{ text: 'Blue.' }] } }] });
    });

    const first = visitor();
    const second = visitor();
    const doc = await first(() => documents.create('sample.txt', Buffer.from('There are blue chairs.')));
    const query = () => documents.answer(doc.id, 'What colour are the chairs?');

    assert.equal((await first(query)).text, 'Blue.');
    assert.deepEqual(await second(documents.list), []);
    await assert.rejects(second(query), { code: 'ENOENT' });
    await assert.rejects(second(() => documents.remove(doc.id)), { code: 'ENOENT' });
    assert.equal((await first(documents.list)).length, 1);
    await first(() => documents.remove(doc.id));
});
