import test from 'node:test';
import assert from 'node:assert/strict';
import { splitPages } from '../models/document.js';
import { resumeAnswer } from '../models/resume.js';

const chunks = splitPages([
    'Alex Doe Software Engineer | +91 00000 00000 | alex@example.org ' +
    'PROFESSIONAL SUMMARY Developer with 8 years of experience. ' +
    'CORE TECHNICAL SKILLS PHP, Laravel PROFESSIONAL EXPERIENCE ' +
    'Developer (Laravel) Jun 2022 – Jul 2025 Example Co ● Built a billing platform.',
    '● Designed a report generator. ADDITIONAL INFORMATION Availability: Immediate Joiner | City: Example'
]);

const ask = question => resumeAnswer(chunks, question, 20);

test('returns exact contact fields without exposing adjacent details', () => {
    assert.equal(ask("what is candidate's name").text, 'Alex Doe');
    assert.equal(ask('what is candidates mail').text, 'alex@example.org');
    assert.equal(ask('what is candidates mobile').text, '+91 00000 00000');
    assert.equal(ask('candidate availability').text, 'Immediate Joiner');
});

test('retrieves projects across pages and preserves dates for skill questions', () => {
    const projects = ask('What projects has the candidate worked on?');
    assert.deepEqual(projects.sources.map(source => source.page), [1, 2]);
    assert.match(ask('How many years of experience?').text, /8 years/);
    const role = ask('What is the experience with Laravel?');
    assert.match(role.text, /Jun 2022 – Jul 2025/);
    assert.doesNotMatch(role.text, /8 years/);
});

test('unrelated questions and other documents stay on the normal retrieval path', () => {
    assert.equal(ask('What is the expected salary?'), null);
    assert.equal(resumeAnswer(splitPages(['Company name: Example']), 'name', 20), null);
});
