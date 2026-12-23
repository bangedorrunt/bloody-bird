// Records what the reference's `json5` package says about hand-picked and random inputs
// into tests/fixtures/json5_reference.json. `src/lib/json5_tests.blood` replays them.
//
//   node scripts/differential/json5.mjs <dir-with-reference-and-node_modules>
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const reference = path.resolve(process.argv[2] ?? path.join(root, 'reference/bird-tweet-cli'));
const JSON5 = createRequire(path.join(reference, 'package.json'))('json5');

const picked = [
  '{ nope', '{', '{a:}', '{a 1}', '[1,,2]', '"unterminated', '/* unterminated', '/x', '/', 'tru', 'truex',
  'nul', 'nope', 'Infinit', '-Infinity', '+Infinity', '-NaN', '-Inx', '01', '{a:01}', '{a:-01}', '.', '.e1',
  '{a:+}', '{a:1e}', '{a:1e+}', '{a:0x}', '{a:1} extra', '1 2', '', '  ', '// only a comment',
  "{a:'\\1'}", "{a:'\\01'}", "{a:'\\0'}", "{a:'\\q'}", "{a:'\\é'}", "'line\\\u2028next'", "'a\nb'", "{a:'x\\xZ'}",
  "{a:'\\u12'}", "{a:'\\u{41}'}", "{a:'\\uD83D'}", "{a:'\\uD83D\\uDE00'}", "{a:'\\uD83Dx'}", "{a:'\\uDE00'}", '{\n  a: 1\n  b: 2\n}', '{\n\n  a: @\n}', '{é: 1, b: "é" x}', '\ufeff{a:1}', '{a:\u00a01}',
  '{a:1}// c\r[', '{\\u0061b: 1}', '{a\\u00e9: 1}', '{\\x61: 1}', '{\\u00g1: 1}', '{a:1,}', '[,]', '{,}', '{a:1,,}', '"a\u0001b" x', '{a:1}\u0001', '{a:1}\t\'', '{a:1}\\',
  '{"a":"b"', '{a', '{a:[1', '[', '[1', '[1,', '{a:1,', '😀', '{a:"😀" 😀}', '\n\n]',
];

let state = 0x2545f491;
const random = (bound) => {
  state ^= state << 13;
  state >>>= 0;
  state ^= state >>> 17;
  state ^= state << 5;
  state >>>= 0;
  return state % bound;
};
const tokens = [
  '{', '}', '[', ']', ':', ',', '"', "'", 'a', 'b', '1', '0', '.', '-', '+', 'e', 'x', ' ', '\n', '/', '*',
  '\\', 't', 'n', '_', '$', '\\u0041', '\\u00e9', 'u12', 'é', '\u00a0', '\ufeff', 'true', 'false', 'null', 'Infinity', 'NaN', 'key:',
];
const inputs = [...picked];
while (inputs.length < 700) {
  let text = random(2) === 0 ? '{' : '';
  const length = 1 + random(10);
  for (let i = 0; i < length; i += 1) {
    text += tokens[random(tokens.length)];
  }
  inputs.push(text);
}

// Grammatical documents, so the accepting half of the grammar is compared value for value.
const pick = (list) => list[random(list.length)];
const gap = () => pick(['', '', ' ', '\n', '\t', '\u00a0', '\ufeff', '\u2028', '// c\n', '/* c */', '/**/']);
const text = () => pick(['"a"', "'b c'", '"\\u00e9"', "'\\x41\\n'", '"q\\\nr"', "'\\0'", '"é😀"', "'\\a\\/'"]);
const scalar = () => pick(['null', 'true', 'false', '0', '-0', '7', '+12', '0x1F', '-0XA', '.5', '5.', '1e3', '2.5E-2', text()]);
const value = (depth) => {
  const kind = depth > 2 ? 0 : random(3);
  if (kind === 0) {
    return scalar();
  }
  const names = kind === 1 ? [] : ['a', 'b_', '$c', '"d e"', "'f'", 'é', 'g\\u0041', 'null'];
  const items = [];
  const count = random(4);
  for (let i = 0; i < count; i += 1) {
    const name = kind === 1 ? '' : `${names.splice(random(names.length), 1)[0]}${gap()}:${gap()}`;
    items.push(`${name}${value(depth + 1)}${gap()}`);
  }
  const body = `${gap()}${items.join(`,${gap()}`)}${items.length && random(2) ? ',' : ''}${gap()}`;
  return kind === 1 ? `[${body}]` : `{${body}}`;
};
while (inputs.length < 1000) {
  inputs.push(`${gap()}${value(0)}${gap()}`);
}

const cases = inputs.map((input) => {
  try {
    // JSON cannot spell Infinity or NaN, so those documents compare acceptance only.
    let finite = true;
    const value = JSON.stringify(JSON5.parse(input), (_, v) => {
      finite &&= typeof v !== 'number' || Number.isFinite(v);
      return v;
    });
    return { input, error: '', value: finite ? value : '' };
  } catch (error) {
    return { input, error: error.message, value: '' };
  }
});
fs.writeFileSync(path.join(root, 'tests/fixtures/json5_reference.json'), `${JSON.stringify(cases, null, 1)}\n`);
console.log(`recorded ${cases.length} json5 cases, ${cases.filter((c) => c.error).length} rejected`);
