import test from 'node:test';
import assert from 'node:assert/strict';
import { splitPages } from '../models/document.js';

test('preserves page numbers including blank pages', () => {
    assert.equal(splitPages(['', 'Leave policy'])[0].page, 2);
});

test('overlaps adjacent chunks by 20 words', () => {
    const words = Array.from({ length: 130 }, (_, i) => String(i));
    const chunks = splitPages([words.join(' ')]);

    assert.equal(chunks.length, 2);
    assert.equal(chunks[1].text.split(' ')[0], '85');
});

test('rejects empty documents', () => {
    assert.throws(() => splitPages(['  ']), /No readable/);
});
