// Lists t('…') strings in src/ that have no English entry in en.json or extra.json.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'src');
const dict = { ...require('../src/i18n/en.json'), ...require('../src/i18n/extra.json') };
const demo = fs.readFileSync(path.join(root, 'data', 'demo.ts'), 'utf8');
const missing = new Set();
const bangla = /[ঀ-৿]/;
function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (p.includes(`${path.sep}i18n${path.sep}`)) continue;
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.tsx?$/.test(f)) {
      const raw = fs.readFileSync(p, 'utf8');
      if (raw.includes('i18n-check: bilingual-inline')) continue;
      const src = raw.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      // Every plain Bangla string literal ('…' or "…") may reach t(), directly or via a variable.
      // Template literals (`…${x}…`) are language-specific branches and are skipped.
      for (const m of src.matchAll(/(['"])((?:(?!\1)[^\n\\])+)\1/g)) {
        if (bangla.test(m[2]) && !dict[m[2]]) missing.add(m[2]);
      }
    }
  }
}
walk(root);
// Every Bangla string literal in the demo data is rendered through t().
for (const m of demo.matchAll(/'([^']+)'/g)) if (bangla.test(m[1]) && !dict[m[1]]) missing.add(m[1]);
if (missing.size) {
  console.log(`${missing.size} string(s) missing English:`);
  for (const s of missing) console.log('  ' + s);
  process.exit(1);
}
console.log('i18n: all strings translated');
