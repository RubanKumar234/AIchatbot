import * as documents from '../models/document.js';

export async function handle(request, url) {
    const route = request.method + ' ' + url.pathname;
    const id = url.searchParams.get('id');

    if (route === 'GET /documents') {
        return { documents: await documents.list(), ready: await documents.ready() };
    }

    if (route === 'DELETE /documents') {
        await documents.remove(id);
        return { deleted: true };
    }

    const parts = [];
    let size = 0;

    for await (const part of request) {
        size += part.length;
        if (size > 5000000) throw new Error('Maximum upload is 5 MB.');
        parts.push(part);
    }

    const body = Buffer.concat(parts);

    if (route === 'POST /documents') {
        const name = url.searchParams.get('name');

        if (!name || name.length > 200 || !/\.(pdf|txt)$/i.test(name)) {
            throw new Error('Choose a PDF or TXT file.');
        }

        return documents.create(name, body);
    }

    if (route === 'POST /questions') {
        const question = body.toString().trim();
        if (!question || question.length > 500) throw new Error('Enter 1–500 characters.');
        return documents.answer(id, question);
    }

    throw new Error('Unknown request.');
}
