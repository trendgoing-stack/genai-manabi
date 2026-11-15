// 照合の指摘（work/<章id>-qa.json）を一覧にし、選んだ指摘の fix を data/ に反映する（開発用・Node）
// 使い方:
//   node tools/qa.mjs                 一覧（重さごとの件数と、各指摘。text が data/ のどこにあるかも表示）
//   node tools/qa.mjs apply 番号...   一覧の番号の指摘について、text を fix に置き換える（text が1か所だけにあるときだけ）
//   node tools/qa.mjs apply all       blocker・major をすべて反映する（--minor を付けると minor も）
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, readJson } from './load-data.mjs';

const WORK = path.join(ROOT, 'work');
const ORDER = { blocker: 0, major: 1, minor: 2 };

const meta = await readJson('data/meta.json');
const dataFiles = [...meta.textFiles, ...meta.quizFiles, meta.glossaryFile].map((f) => `data/${f}`).concat('js/render/demo.js');
const contents = new Map();
for (const f of dataFiles) contents.set(f, await readFile(path.join(ROOT, f), 'utf8'));

// JSON の中では " や改行がエスケープされているので、探す文字列も同じ形にする
const inFile = (file, s) => (file.endsWith('.json') ? JSON.stringify(s).slice(1, -1) : s);
const count = (hay, needle) => (needle ? hay.split(needle).length - 1 : 0);

const files = (await readdir(WORK)).filter((f) => f.endsWith('-qa.json')).sort();
const issues = [];
for (const f of files) {
  const qa = JSON.parse(await readFile(path.join(WORK, f), 'utf8'));
  for (const it of qa.issues ?? []) {
    const hits = [];
    for (const [file, text] of contents) {
      const n = count(text, inFile(file, it.text ?? ''));
      if (n) hits.push({ file, n });
    }
    issues.push({ ...it, chapter: qa.chapterId, hits });
  }
}
issues.sort((a, b) => (ORDER[a.severity] ?? 9) - (ORDER[b.severity] ?? 9) || String(a.where).localeCompare(String(b.where)));
issues.forEach((it, i) => (it.no = i + 1));

const [mode, ...args] = process.argv.slice(2);
if (mode !== 'apply') {
  const tally = {};
  for (const it of issues) tally[it.severity] = (tally[it.severity] ?? 0) + 1;
  console.log(`照合ファイル ${files.length}件／指摘 ${issues.length}件（${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join('・') || 'なし'}）\n`);
  for (const it of issues) {
    const where = it.hits.length === 1 && it.hits[0].n === 1 ? it.hits[0].file : it.hits.length ? `複数か所（${it.hits.map((h) => `${h.file}×${h.n}`).join(', ')}）` : '見つからない（手で直す）';
    console.log(`#${it.no} [${it.severity}] ${it.where}　→ ${where}`);
    console.log(`  元：${it.text}`);
    console.log(`  問題：${it.problem}`);
    console.log(`  根拠：${it.evidence}`);
    console.log(`  直し：${it.fix}\n`);
  }
} else {
  const withMinor = args.includes('--minor');
  const picked = args.includes('all') ? issues.filter((it) => withMinor || it.severity !== 'minor') : issues.filter((it) => args.includes(String(it.no)));
  let done = 0;
  for (const it of picked) {
    if (it.hits.length !== 1 || it.hits[0].n !== 1 || !it.fix) {
      console.log(`#${it.no} は反映できない（text が1か所に決まらないか、fix が無い）：${it.where}`);
      continue;
    }
    const file = it.hits[0].file;
    contents.set(file, contents.get(file).replace(inFile(file, it.text), () => inFile(file, it.fix)));
    await writeFile(path.join(ROOT, file), contents.get(file));
    console.log(`#${it.no} を反映：${file}（${it.where}）`);
    done++;
  }
  console.log(`\n${done}/${picked.length}件を反映。data を変えたら、dataVersion と sw.js の VERSION を上げて、node tools/validate.mjs を通す`);
}
