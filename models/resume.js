// Rebuild page text from the existing overlapping index, including older uploads.
function restorePages(chunks, overlap) {
    const pages = new Map();

    for (const { page, text } of chunks) {
        const previous = pages.get(page);
        const words = text.split(' ');
        const prefix = words.slice(0, overlap).join(' ');
        const next = previous?.endsWith(prefix) ? words.slice(overlap).join(' ') : text;

        pages.set(page, previous ? previous + ' ' + next : next);
    }

    return Array.from(pages, ([page, text]) => ({ page, text }));
}

function result(sources) {
    if (!sources.length) return null;

    return {
        text: sources.map(source => source.text).join('\n'),
        sources,
        extracted: true
    };
}

function findField(pages, pattern) {
    for (const { page, text } of pages) {
        const match = text.match(pattern);
        if (match) return result([{ page, text: match[1].trim() }]);
    }

    return null;
}

function datedExperience(pages, skill) {
    const sources = [];
    const dates = /\b[A-Za-z]{3,9} \d{4}\s*[-–—]\s*(?:[A-Za-z]{3,9} \d{4}|Present)\b/;

    for (const { page, text } of pages) {
        const entries = text.split(/[●•▪]/);

        entries.forEach((entry, index) => {
            const period = entry.match(dates);
            if (!period) return;

            const title = entry.slice(0, period.index).split(/EXPERIENCE |\. /).pop().trim();
            const task = entries[index + 1] || '';
            const words = (title + ' ' + task).toLowerCase().split(/\W+/);
            if (!words.includes(skill)) return;

            sources.push({ page, text: [title, entry.slice(period.index), task].join(' ').trim() });
        });
    }

    return result(sources);
}

function projectList(pages) {
    const sources = [];
    const artifact = /\b(?:ERP|portal|platform|system|systems|application|dashboard|website|CMS|module|generator|app)\b/i;
    const action = /^(?:designed|built|develop\w*|delivered|created|maintained|integrated|implemented|led)\b/i;

    for (const { page, text } of pages) {
        const bullets = text.split(/[●•▪]/).slice(1);

        for (const bullet of bullets) {
            const sentence = bullet.trim().split(/\.\s| EDUCATION\b/)[0];
            if (!action.test(sentence) || !artifact.test(sentence)) continue;

            sources.push({ page, text: '• ' + sentence });
        }
    }

    return result(sources);
}

export function resumeAnswer(chunks, question, overlap) {
    const resume = /\b(?:professional summary|technical skills|professional experience|work experience|employment history|curriculum vitae)\b/i;
    if (!chunks.some(chunk => resume.test(chunk.text))) return null;

    const pages = restorePages(chunks, overlap);
    const q = question.toLowerCase().replace(/[’']/g, '');
    const first = pages[0];
    const header = first.text.split(/\b(?:professional summary|technical skills|work experience)\b/i)[0];
    const contact = [{ page: first.page, text: header }];

    if (/\b(?:e-?mail|mail)\b/.test(q) && !/\b(?:write|send|draft|compose)\b/.test(q)) {
        return findField(pages, /([\w.+-]+@[\w.-]+\.[a-z]{2,})\b/i);
    }

    if (/\b(?:mobile|phone|telephone|contact number|cell)\b/.test(q) && !/\b(?:app|development|developer|apps)\b/.test(q)) {
        return findField(contact, /((?:\+\d{1,3}[\s-]?)?(?:\d[\s()-]?){9,14}\d)\b/);
    }

    if (/\bname\b/.test(q) && !/\b(?:company|employer|college|project|school|client|course)\b/.test(q)) {
        return findField(contact, /^(?:name\s*:\s*)?([\p{L}.'-]+(?:\s+[\p{L}.'-]+){0,5}?)\s+(?=(?:senior|junior|full[- ]stack|software|web|backend|frontend|php|java|python|developer|engineer|email|phone|mobile)\b|[|+])/iu);
    }

    if (/\b(?:availability|available|join|joining|notice period)\b/.test(q)) {
        return findField(pages, /availability\s*:\s*([^|●•]{1,65})(?=\s*\||$)/i)
            ?? findField(pages, /\b(available immediately|immediate joiner)\b/i);
    }

    if (/\bprojects?\b/.test(q) && !/\b(?:how many|which company|when|duration|last|first|latest|using|with|in)\b/.test(q)) {
        return projectList(pages);
    }

    if (/\b(?:technical skills|skill set|skillset|skills)\b/.test(q) && !/\b(?:does .* know|missing|lack|improve)\b/.test(q)) {
        return findField(pages, /(?:core )?technical skills\s*:?\s*(.+?)(?=\s+(?:professional experience|work experience|employment history|education)\b)/i);
    }

    const skill = q.match(/\bexperience (?:with|in|using) ([a-z0-9]+)\b/)
        ?? q.match(/\b([a-z0-9]+) experience\b/);
    if (skill) {
        const roles = datedExperience(pages, skill[1]);
        if (roles) return roles;
    }

    if (/\b(?:years?|total|overall|how long)\b/.test(q) && /\bexperience\b/.test(q)
        && !/\b(?:in|with|using|at|as|laravel|php|java|python)\b/.test(q)) {
        return findField(pages, /(\d+(?:\.\d+)?\+?\s+years? (?:of )?(?:professional )?experience)\b/i);
    }

    return null;
}
