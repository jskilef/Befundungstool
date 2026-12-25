'use strict';
/* How good is an AI model at Review, at drafting the impression and at Revise? Runs made-up reports with the questions,
   answer formats and rules of the app and keeps every answer.
     node scripts/ai-quality.cjs --gguf <file.gguf> [--out answers.json]
     node scripts/ai-quality.cjs --lmstudio <model id> [--endpoint http://127.0.0.1:1234]
     node scripts/ai-quality.cjs --show answers.json      reads kept answers with the rules as they are now
     --modes review,draft,revise   --reports 24 (0 = all)   --set test|dev
   Review and draft use tests/helpers/review-reports.cjs, Revise the short reports of tests/helpers/ai-reports.cjs. With the
   same --out file an interrupted run continues. Sends nothing anywhere except to the chosen model on this computer.
   Needs `npm run build` first (--gguf). */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const Contract = require('../src/ai/contract.js');
const Providers = require('../src/ai/providers.js');
const Facts = require('../src/ai/facts.js');
const Review = require('../src/ai/review.js');
const Draft = require('../src/ai/draft.js');
const ReportCheck = require('../src/core/report-check.js');
const Consistency = require('../src/core/consistency.js');
const shortReports = require('../tests/helpers/ai-reports.cjs');
const reviewReports = require('../tests/helpers/review-reports.cjs');

const args = process.argv.slice(2);
const option = (name, standard = '') => { const at = args.indexOf('--' + name); return at < 0 ? standard : args[at + 1] || standard; };

const sectionsOf = report => Object.entries(report.sections).filter(([, text]) => text && text.trim()).map(([id, text]) => ({ id, label: shortReports.LABELS[id], text }));
const quote = text => '„' + text.replace(/\s+/g, ' ').slice(0, 160) + '“';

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
    ask: ({ system, input, grammar, maxTokens, temperature }) => page.evaluate(async q => {
      const answer = await window.qualityRunner.request([{ role: 'system', content: q.system }, { role: 'user', content: q.input }], { grammar: q.grammar, minOutput: q.maxTokens, temperature: q.temperature });
      return answer.choices[0].message.content;
    }, { system, input, grammar, maxTokens, temperature }),
    close: async () => { await browser.close(); server.close(); }
  };
}

function lmStudioModel(model) {
  const endpoint = option('endpoint', 'http://127.0.0.1:1234') + '/v1/chat/completions';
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

/* Asks the model, or takes the answer it has given to the same question before. ask.time: seconds of the last report. */
function keeper(model, out, answers) {
  const ask = async question => {
    const key = crypto.createHash('sha1').update(question.system + '\n' + question.input).digest('hex').slice(0, 16);
    if (!answers[key]) {
      if (!model) throw Object.assign(new Error('No answer kept for this question.'), { missing: true });
      const start = Date.now(), text = await model.ask({ temperature: 0, ...question });
      answers[key] = { text, seconds: (Date.now() - start) / 1000 };
      fs.writeFileSync(out, JSON.stringify(answers, null, 1));
    }
    ask.time += answers[key].seconds;
    return answers[key].text;
  };
  ask.time = 0;
  return ask;
}
// Faultless reports and reports with a planted error in turn
function chosen(half, max) {
  const { clean, bad } = reviewReports[half], list = [];
  for (let i = 0; i < Math.max(clean.length, bad.length); i++) list.push(...[clean[i], bad[i]].filter(Boolean));
  return max ? list.slice(0, max) : list;
}

/* Rules cannot judge what an answer is worth, so everything is printed to be read. */
const MODES = {
  // Found: a note about the planted words. Every other contradiction is wrong, every typo that was not planted too.
  async review(ask, reports) {
    const total = { faultless: 0, wrongNotes: 0, planted: 0, foundByModel: 0, foundByRules: 0, foundTogether: 0, typos: 0, typosFound: 0, wrongTypos: 0, unusable: 0 };
    await each(reports, ask, total, async report => {
      const sections = sectionsOf(report), result = await Review.run(sections, { language: 'de', ask });
      const hits = place => !!report.plant && place.sectionId === 'impression' && place.start <= report.plant.at + report.plant.length && place.end + 1 >= report.plant.at;
      const found = result.conflicts.some(c => hits(c.first)), rules = [...ReportCheck.run(sections), ...Consistency.run(sections)].some(n => n.type !== 'placeholder');
      if (report.plant) { total.planted++; total.foundByModel += found; total.foundByRules += rules; total.foundTogether += found || rules; } else total.faultless++;
      console.log((report.plant ? ' planted: ' + report.plant.change + (found ? ' => found' : ' => not found') + (rules ? ', fixed rules find it' : '') : ' faultless') + ` (${result.statements} statements, ${result.compared} pairs)`);
      for (const c of result.conflicts) { if (!hits(c.first)) total.wrongNotes++; console.log(`  ${hits(c.first) ? 'note' : 'WRONG'}: ${c.kind}: ${quote(c.first.text)} – ${quote(c.second.text)}`); }
      if (report.typo) { total.typos++; if (result.typos.some(t => t.first.text === report.typo[0])) total.typosFound++; else console.log('  typo not found: ' + report.typo.join(' -> ')); }
      for (const t of result.typos) { const right = report.typo?.[0] === t.first.text; if (!right) total.wrongTypos++; console.log(`  ${right ? 'typo' : 'WRONG typo'}: ${t.first.text} -> ${t.right}`); }
      total.unusable += result.unusable;
    });
    return total;
  },
  async draft(ask, reports) {
    const total = { drafts: 0, lines: 0, markedLines: 0, linesWithNewWords: 0, abnormalNotMentioned: 0, unusable: 0 };
    await each(reports.filter(r => !r.plant), ask, total, async report => {
      const sections = sectionsOf(report).filter(s => s.id !== 'impression'), question = Draft.question(sections, { language: 'de' }), lines = question.read(await ask(question));
      console.log('\n' + question.input + '\n  by hand: ' + report.sections.impression.replace(/\n/g, ' '));
      if (!lines) { total.unusable++; console.log('  unusable answer'); return; }
      const { rows, left } = Draft.check(lines.map(l => l.text).join('\n'), lines, sections);
      total.drafts++; total.lines += rows.length; total.abnormalNotMentioned += left.length;
      for (const row of rows) {
        const hard = row.marks.filter(m => m.kind !== 'added' && m.kind !== 'elsewhere');
        if (hard.length) total.markedLines++; else if (row.marks.length) total.linesWithNewWords++;
        console.log(`  > ${row.text} [${row.sources.map(s => s.id)}]${row.marks.map(m => ' ' + m.kind + ': ' + (m.before ? quote(m.before) + ' -> ' : '') + quote(m.after)).join(';')}`);
      }
      if (left.length) console.log('  not mentioned: ' + left.map(s => s.id).join(', '));
    });
    return total;
  },
  async revise(ask) {
    const total = { revised: 0, changedFacts: 0, typos: 0, typosFixed: 0, unusable: 0 };
    await each(shortReports, ask, total, async report => {
      const sections = sectionsOf(report);
      const text = await ask({
        system: Contract.systemPrompt('revise', Contract.defaultPrompts('de').revise, 'de', { promptLanguage: 'de' }),
        input: Contract.userInput({ sections, template: { name: 'Strukturierter Befund', style: '' }, reportLanguage: 'German' }),
        schema: Contract.responseSchema('revise', { sections }), grammar: Contract.responseGrammar('revise', { sections }), maxTokens: Contract.outputTokens('revise', sections), temperature: 0.2
      });
      let parsed;
      try { parsed = Contract.parse(text, 'revise', sections.map(s => s.id)); } catch { total.unusable++; console.log('  unusable answer'); return; }
      for (const s of parsed.sections) {
        const original = report.sections[s.id], revised = Facts.tidy(original, s.text, { id: s.id, label: shortReports.LABELS[s.id] });
        if (revised === original) continue;
        const facts = Facts.changes(original, revised);
        total.revised++;
        if (facts.length) total.changedFacts++;
        console.log('  ' + s.id + ': ' + original + '\n    -> ' + revised.replace(/\n/g, ' ⏎ '));
        for (const c of facts) console.log('       ' + c.kind + ': ' + (c.before || '–') + ' -> ' + (c.after || '–'));
      }
      if (report.typo) {
        total.typos++;
        if (parsed.sections.some(s => report.sections[s.id].includes(report.typo[0]) && s.text.includes(report.typo[1]) && !s.text.includes(report.typo[0]))) total.typosFixed++;
      }
    });
    return total;
  }
};
async function each(reports, ask, total, work) {
  let seconds = 0, done = 0;
  for (const report of reports) {
    ask.time = 0;
    console.log('\n' + report.id);
    try { await work(report); done++; seconds += ask.time; } catch (error) {
      if (error.missing) { console.log('  no answers kept'); continue; }
      total.unusable++;
      console.log('  ' + error.message);
    }
  }
  total.reports = done;
  total.secondsPerReport = Math.round(seconds / Math.max(1, done));
}

(async () => {
  const show = option('show'), out = path.resolve(show || option('out', 'ai-quality-answers.json'));
  const model = show ? null : option('gguf') ? await ggufModel(path.resolve(option('gguf'))) : option('lmstudio') ? lmStudioModel(option('lmstudio')) : null;
  if (!model && !show) { console.log('Use --gguf <file>, --lmstudio <model id> or --show <answers.json>.'); process.exitCode = 1; return; }
  const ask = keeper(model, out, fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {});
  const reports = chosen(option('set', 'test'), Number(option('reports', '24'))), totals = {};
  for (const mode of option('modes', 'review,draft,revise').split(',')) { console.log('\n===== ' + mode); totals[mode] = await MODES[mode](ask, reports); }
  await model?.close();
  console.log('\n', totals, '\nAnswers: ' + out);
})().catch(error => { console.error(error); process.exitCode = 1; });
