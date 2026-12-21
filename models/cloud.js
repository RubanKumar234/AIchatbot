import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const hosted = process.env.DOCUMIND_CLOUD === '1';
const context = new AsyncLocalStorage();
const sessions = new Map();
const root = hosted ? mkdtempSync(join(tmpdir(), 'documind-')) : null;
const lifetime = 30 * 60 * 1000;
let busy = false;

export function directory() {
    if (!hosted) return 'data';
    if (!context.getStore()) throw new Error('Session required.');
    return join(root, context.getStore());
}

if (hosted) {
    setInterval(() => {
        if (busy) return;

        for (const [id, expires] of sessions) {
            if (expires > Date.now()) continue;
            sessions.delete(id);
            rm(join(root, id), { recursive: true, force: true }).catch(() => {
                console.warn('Temporary folder cleanup failed.');
            });
        }
    }, 60000).unref();
}

export async function withSession(request, response, task) {
    if (!hosted) return task();
    if (busy) throw new Error('Demo busy. Try again shortly.');

    let id = request.headers.cookie?.match(/(?:^|; )__Host-documind=([a-f0-9-]+)/)?.[1];
    if (!id || !(sessions.get(id) > Date.now())) {
        if (sessions.size >= 100) throw new Error('Demo session limit reached.');
        id = randomUUID();
        response.setHeader('Set-Cookie', '__Host-documind=' + id + '; Secure; HttpOnly; SameSite=Lax; Path=/');
    }

    sessions.set(id, Date.now() + lifetime);
    busy = true;
    try {
        return await context.run(id, task);
    } finally {
        busy = false;
    }
}

const api = 'https://generativelanguage.googleapis.com/v1beta/models/';
const encoder = 'gemini-embedding-001';
const generators = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

async function call(method, payload) {
    const response = await fetch(api + method, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': process.env.GEMINI_API_KEY
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(45000)
    });

    if (response.status === 429) throw new Error('Free AI quota reached. Try again later.');
    if (!response.ok) {
        const error = new Error('Gemini request failed (' + response.status + ').');
        error.status = response.status;
        throw error;
    }
    return response.json();
}

export async function gemini(endpoint, body) {
    if (endpoint === 'embed') {
        const requests = body.input.map(text => ({
            model: 'models/' + encoder,
            content: { parts: [{ text }] },
            outputDimensionality: 768
        }));
        const result = await call(encoder + ':batchEmbedContents', { requests });
        return { embeddings: result.embeddings.map(item => item.values) };
    }

    const payload = {
        systemInstruction: { parts: [{ text: body.system }] },
        contents: [{ role: 'user', parts: [{ text: body.prompt }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 1024 }
    };

    for (const generator of generators) {
        try {
            const result = await call(generator + ':generateContent', payload);
            const parts = result.candidates?.[0]?.content?.parts || [];
            return { response: parts.filter(part => !part.thought).map(part => part.text).join('') };
        } catch (error) {
            if (![404, 500, 502, 503, 504].includes(error.status) && error.name !== 'TimeoutError') {
                throw error;
            }
        }
    }

    return { unavailable: true };
}
