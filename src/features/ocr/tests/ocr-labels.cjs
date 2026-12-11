// Unit tests for question box splitting and OCR pronoun/bar text repair.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');

const ROOT = path.resolve(__dirname, '../../../..');

(async () => {
  const {splitQuestionBoxes} = await import(
    pathToFileURL(path.join(ROOT, 'src/features/ocr/page/question-box.js')).href
  );

  for (const label of ['Câu hỏi', 'Cau hoi', 'Câu hoi', 'Question', 'Questiong']) {
    const parts = splitQuestionBoxes(`Intro\n${label}:\nWhich place?\nA) Ha Long Bay\nB) Grand Canyon\nPlease answer using this format:\nAnswer: [your answer]`);
    assert.equal(parts.filter(p => p.q).length, 1, label);
    assert.match(parts.find(p => p.q).t, /B\) Grand Canyon/);
    assert.doesNotMatch(parts.find(p => p.q).t, /Please answer|Answer:/);
  }
  assert.equal(splitQuestionBoxes('Questioning the result is useful.').some(p => p.q), false);
  assert.equal(splitQuestionBoxes('Question: First?\nQuestion: Second?').filter(p => p.q).length, 2);

  const scope = {};
  vm.createContext(scope);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/features/ocr/engine/ocr-fidelity.js'), 'utf8'), scope);
  for (const [input, expected] of [
    ['| am ready. | think so.', 'I am ready. I think so.'],
    ["|’m ready and | want to go.", "I’m ready and I want to go."],
    ['|x| = 2; A | B; ||; | 5', '|x| = 2; A | B; ||; | 5'],
    ['I am ready.', 'I am ready.'],
  ]) assert.equal(scope.repairOcrText(input), expected);

  console.log('PASS: question label variants, box boundaries, pronoun repair, and literal bars.');
})().catch(e => { console.error(e); process.exitCode = 1; });
