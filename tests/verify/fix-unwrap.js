const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results = results.concat(walk(full));
    else if (entry.name.endsWith('.ts')) results.push(full);
  }
  return results;
}

let updatedFiles = 0;
let updatedLines = 0;
for (const file of walk('src')) {
  const orig = fs.readFileSync(file, 'utf8');
  const next = orig.replace(
    /^(\s*)const\s+([a-zA-Z0-9_]+)\s*=\s*require\((['"][^'"]+['"])\);/gm,
    (m, indent, name, modPath) => {
      if (!modPath.includes('.')) return m;
      updatedLines++;
      return `${indent}const _${name}_mod = require(${modPath});\n${indent}const ${name} = _${name}_mod?.default || _${name}_mod;`;
    }
  );
  if (next !== orig) {
    fs.writeFileSync(file, next, 'utf8');
    updatedFiles++;
  }
}
console.log('FIXED_FILES:', updatedFiles, 'FIXED_REQUIRES:', updatedLines);
