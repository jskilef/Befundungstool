'use strict';
/* How good is an AI model at Review and Revise? Runs the made-up reports with planted errors
   (tests/helpers/ai-reports.cjs) with the prompts and answer rules of the app and keeps the answers.
     node scripts/ai-quality.cjs --gguf <file.gguf> [--out answers.json]
     node scripts/ai-quality.cjs --lmstudio <model id> [--endpoint http://127.0.0.1:1234]
     node scripts/ai-quality.cjs --show answers.json
   Sends nothing anywhere except to the chosen model on this computer. Needs `npm run build` first (--gguf). */
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const Contract = require('../src/ai/contract.js');
const Providers = require('../src/ai/providers.js');
const Facts = require('../src/ai/facts.js');
const reports = require('../tests/helpers/ai-reports.cjs');

const args = process.argv.slice(2);
const option = name => { const at = args.indexOf('--' + name); return at < 0 ? '' : args[at + 1] || ''; };
const only = option('only').split(',').filter(Boolean);
const modes = (option('modes') || 'review,revise').split(',');

const sectionsOf = report => Object.entries(report.sections).map(([id, text]) => ({ id, label: reports.LABELS[id], text }));

function request(report, mode) {
  const sections = sectionsOf(report);
  return {
    system: Contract.systemPrompt(mode, Contract.defaultPrompts('de')[mode], 'de', { promptLanguage: 'de' }),
    input: Contract.userInput({ sections, template: { name: 'Strukturierter Befund', style: '' }, reportLanguage: 'German' }),
    schema: Contract.responseSchema(mode, { sections }),
    grammar: Contract.responseGrammar(mode, { sections }),
    minOutput: Contract.outputTokens(mode, sections)
  };
}

// The model file runs in the browser with the app's own runner.
async function ggufModel(file) {
  if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync(path.join(root, '.playwright-browsers'))) process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(root, '.playwright-browsers');
  const { chromium } = require('@playwright/test');
  const { createServer } = require('../server/local-server.cjs');
  const server = createServer({ root: path.join(root, 'dist') });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ ...(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } } : {}) });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  await page.evaluate(() => { document.body.innerHTML = '<input type="file" id="modelFile">'; });
  await page.locator('#modelFile').setInputFiles(file);
  await page.evaluate(() => { window.qualityRunner = window.AiGguf.createRunner(); window.qualityRunner.setFile(document.querySelector('#modelFile').files[0]); });
  return {
    ask: r => page.evaluate(async ({ system, input, grammar, minOutput }) => {
      const answer = await window.qualityRunner.request([{ role: 'system', content: system }, { role: 'user', content: input }], { grammar, minOutput });
      return answer.choices[0].message.content;
    }, r),
    close: async () => { await browser.close(); server.close(); }
  };
}

function lmStudioModel(model) {
  const endpoint = (option('endpoint') || 'http://127.0.0.1:1234') + '/v1/chat/completions';
  return {
    ask: async ({ system, input, schema }) => {
      const { url, headers, body } = Providers.buildRequest('lmstudio', endpoint, '', model, system, input, { schema });
      const response = await fetch(url, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return Providers.responseText(await response.json(), 'lmstudio');
    },
    close: async () => {}
  };
}

// Some models only repeat the report as a "note".
const echo = (detail, sections) => { const text = detail.replace(/^\s*[\p{L} ]{3,30}:\s*/u, '').trim(); return sections.some(s => s.text.includes(detail.trim()) || s.text.includes(text)); };

/* Counts by fixed rules. A planted contradiction counts as found if one note names both sides of it and is not just
   the repeated report; every note on a faultless report counts as a false alarm; a revised section with changed facts (src/ai/facts.js) as changed.
   Rules cannot judge what the notes and texts are worth, so everything is printed to be read. */
function judge(answers) {
  const total = { found: 0, errors: 0, falseAlarms: 0, faultless: 0, invalid: 0, typos: 0, typosFixed: 0, revised: 0, changedFacts: 0, seconds: { review: 0, revise: 0 } };
  for (const { id, mode, text, seconds } of answers) {
    const report = reports.find(r => r.id === id), sections = sectionsOf(report);
    total.seconds[mode] += seconds;
    let parsed;
    try { parsed = Contract.parse(text, mode, sections.map(s => s.id)); } catch { total.invalid++; console.log('\n' + id + ' ' + mode + ': unusable answer'); continue; }
    const notes = parsed.issues.map(i => i.category + ': ' + i.detail);
    console.log('\n' + id + ' ' + mode + ' (' + seconds.toFixed(0) + ' s)' + (report.what ? ' – ' + report.what : ' – faultless'));
    for (const n of notes) console.log('  note: ' + n);
    if (mode === 'review') {
      if (report.error) {
        total.errors++;
        const hit = parsed.issues.some(i => !echo(i.detail, sections) && report.error.words.every(w => w.test(i.detail)));
        if (hit) total.found++;
        console.log(hit ? '  => found' : '  => not found');
      } else { total.faultless++; total.falseAlarms += notes.length; }
      continue;
    }
    for (const s of parsed.sections) {
      const original = report.sections[s.id], text = Facts.tidy(original, s.text, { id: s.id, label: reports.LABELS[s.id] });
      if (text === original) continue;
      const facts = Facts.changes(original, text);
      total.revised++;
      if (facts.length) total.changedFacts++;
      console.log('  ' + s.id + ': ' + original + '\n    -> ' + text.replace(/\n/g, ' ⏎ ') + (text === s.text ? '' : ' (formatting removed)'));
      for (const c of facts) console.log('       ' + c.kind + ': ' + (c.before || '–') + ' -> ' + (c.after || '–'));
    }
    if (report.typo) {
      total.typos++;
      if (parsed.sections.some(s => report.sections[s.id].includes(report.typo[0]) && s.text.includes(report.typo[1]) && !s.text.includes(report.typo[0]))) total.typosFixed++;
    }
  }
  return total;
}

(async () => {
  const show = option('show');
  let answers = [];
  if (show) answers = JSON.parse(fs.readFileSync(show, 'utf8'));
  else {
    const model = option('gguf') ? await ggufModel(path.resolve(option('gguf'))) : option('lmstudio') ? lmStudioModel(option('lmstudio')) : null;
    if (!model) { console.log('Use --gguf <file>, --lmstudio <model id> or --show <answers.json>.'); process.exitCode = 1; return; }
    const out = path.resolve(option('out') || 'ai-quality-answers.json');
    for (const mode of modes) for (const report of reports.filter(r => !only.length || only.includes(r.id))) {
      const start = Date.now();
      let text = '';
      try { text = await model.ask(request(report, mode)); } catch (error) { console.log(report.id + ' ' + mode + ': ' + error.message); }
      answers.push({ id: report.id, mode, seconds: (Date.now() - start) / 1000, text });
      fs.writeFileSync(out, JSON.stringify(answers, null, 1));
    }
    await model.close();
    console.log('Answers: ' + out);
  }
  console.log('\n', judge(answers));
})().catch(error => { console.error(error); process.exitCode = 1; });
