import { create, answer, ready, remove } from './models/document.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

assert(await ready(), 'Start Ollama and download both models.');
const doc = await create('check.pdf', await readFile('example.pdf'));

try {
    assert(doc.ai);
    const reply = await answer(doc.id, 'How many days of paid annual leave are provided?');
    console.log(reply);
    assert(reply.sources.some(source => source.page === 2));
    assert.match(reply.text, /18|eighteen/i);
    console.log('PDF, embeddings, FAISS, generation and citation check passed.');
} finally {
    await remove(doc.id);
}
