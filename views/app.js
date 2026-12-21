const hosted = document.body.hasAttribute('data-hosted');
const storage = hosted ? sessionStorage : localStorage;
const engine = hosted ? 'FAISS + Gemini' : 'FAISS + Qwen';
const $ = selector => document.querySelector(selector);
const panel = $('section');
let current;
let busy = false;

async function api(path, method = 'GET', body) {
    const response = await fetch(path, { method, body, headers: { 'X-Documind': '1' } });
    const result = await response.json();

    if (!response.ok) throw new Error(result.message);
    return result;
}

function element(tag, text, parent) {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
}

async function run(label, task) {
    if (busy) return;
    busy = true;
    $('#status').textContent = label;
    document.body.classList.add('busy');

    try {
        await task();
        $('#status').textContent = '';
    } catch (error) {
        $('#status').textContent = error.message;
    } finally {
        busy = false;
        document.body.classList.remove('busy');
    }
}

function render({ question, text, sources, extracted }) {
    element('p', question, panel).className = 'user';
    const reply = element('article', '', panel);
    const label = current.ai ? 'DocuMind AI' : 'Keyword search';
    element('b', extracted ? 'From the document' : label, reply);
    element('p', text, reply);

    sources.forEach(source => {
        const details = element('details', '', reply);
        element('summary', current.name + ' · Page ' + source.page, details);
        element('p', source.text, details);
    });

    panel.scrollTop = panel.scrollHeight;
}

function showChat() {
    panel.replaceChildren();
    const history = current ? JSON.parse(storage.getItem(current.id) || '[]') : [];

    if (history.length) return history.forEach(render);

    const intro = element('div', '', panel);
    intro.className = 'intro';
    element('span', '✦', intro);
    element('h1', current ? 'What would you like to know?' : 'Ask your documents.', intro);
    element('p', current
        ? current.pages + ' page(s) · ' + current.count + ' passages · ' + (current.ai ? engine : 'Keyword search only')
        : 'Upload a document or try the sample guide to get started.', intro);

    if (current?.name === 'Employee guide.txt') {
        for (const prompt of ['How many days of paid leave do employees receive?', 'What is the learning allowance?']) {
            element('button', prompt, intro).onclick = () => {
                $('#question').value = prompt;
                $('form').requestSubmit();
            };
        }
    }
}

async function refresh(selected) {
    const { documents, ready } = await api('/documents');
    current = documents.find(doc => doc.id === selected) || documents[0];
    $('#mode').textContent = ready ? '● Local AI available' : 'AI offline · Run setup for AI. Try a TXT file for keyword search.';
    if (hosted) {
        $('#mode').textContent = ready ? 'Gemini demo · Fictional data only' : 'Hosted AI unavailable';
    }
    $('#name').textContent = current ? current.name + (current.ai ? ' · AI' : ' · Search only') : 'Document chat';
    $('#remove').disabled = $('#clear').disabled = $('#question').disabled = !current;
    $('nav').replaceChildren();

    documents.forEach(doc => {
        const button = element('button', doc.name, $('nav'));
        button.classList.toggle('active', doc === current);
        button.onclick = () => run('Opening…', () => refresh(doc.id));
    });

    showChat();
}

async function upload(name, file) {
    const label = hosted && typeof file !== 'string' ? 'Demo-' + Date.now() + '.' + name.split('.').pop() : name;
    const doc = await api('/documents?name=' + encodeURIComponent(label), 'POST', file);
    await refresh(doc.id);
}

$('#upload').onclick = () => {
    if (hosted && !confirm('Render and Google Gemini process uploaded text and questions. Google may use them to improve its products. Use only public or fictional data. Continue?')) return;
    $('#file').click();
};
$('#file').onchange = event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) run('Reading and indexing document…', () => upload(file.name, file));
};

$('#sample').onclick = () => run('Preparing sample…', async () => {
    await upload('Employee guide.txt', await (await fetch('/sample.txt')).text());
});

$('#clear').onclick = () => {
    if (busy || !current) return;
    storage.removeItem(current.id);
    showChat();
};

$('#remove').onclick = () => run('Deleting…', async () => {
    if (!confirm('Delete this document and its chat?')) return;
    await api('/documents?id=' + current.id, 'DELETE');
    storage.removeItem(current.id);
    await refresh();
});

$('form').onsubmit = event => {
    event.preventDefault();
    const question = $('#question').value.trim();
    if (!current || !question) return;

    run('Finding relevant passages…', async () => {
        const reply = await api('/questions?id=' + current.id, 'POST', question);
        const history = JSON.parse(storage.getItem(current.id) || '[]');
        history.push({ question, ...reply });
        storage.setItem(current.id, JSON.stringify(history.slice(-30)));
        $('#question').value = '';
        showChat();
    });
};

run('Opening library…', () => refresh());
