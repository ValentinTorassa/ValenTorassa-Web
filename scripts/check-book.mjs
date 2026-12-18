// node scripts/check-book.mjs [path/to/pluma]. Parse literals without running either site's code.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

function literal(node) {
  if (ts.isAsExpression(node)) return literal(node.expression);
  if (ts.isStringLiteral(node)) return node.text;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
  if (ts.isObjectLiteralExpression(node)) return Object.fromEntries(node.properties.map(prop => {
    if (!ts.isPropertyAssignment(prop) || !prop.name.text) throw Error('Expected literal bookstore fields');
    return [prop.name.text, literal(prop.initializer)];
  }));
  if (ts.isNewExpression(node) && node.expression.getText() === 'Set' && node.arguments?.length === 1)
    return literal(node.arguments[0]);
  throw Error('Expected a literal array, object or string');
}

function readArray(root, path, name) {
  const file = resolve(root, path);
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const decl of statement.declarationList.declarations) {
      if (decl.name.getText() !== name || !decl.initializer) continue;
      const value = literal(decl.initializer);
      if (Array.isArray(value) && value.length) return value;
    }
  }
  throw Error(`Missing or empty ${name} in ${file}`);
}

export function differences(web, pluma) {
  const issues = [];
  for (let i = 0; i < Math.max(web.stores.length, pluma.stores.length); i++) {
    const a = web.stores[i], b = pluma.stores[i];
    for (const field of ['id', 'name', 'address']) {
      if (typeof a?.[field] !== 'string' || a[field] !== b?.[field])
        issues.push(`Store #${i + 1} ${field} — Web ${JSON.stringify(a?.[field])}, Pluma ${JSON.stringify(b?.[field])}`);
    }
  }
  for (const tag of new Set(web.tags)) if (!pluma.tags.includes(tag)) issues.push(`Missing from Pluma — ${tag}`);
  for (const tag of new Set(pluma.tags)) if (!web.tags.includes(tag)) issues.push(`Missing from Web — ${tag}`);
  return issues;
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const other = process.argv[2] || resolve(root, '../pluma');
  const web = { stores: readArray(root, 'src/libroContent.ts', 'bookstores'), tags: readArray(root, 'src/bookMetrics.ts', 'refs') };
  const pluma = {
    stores: readArray(other, 'src/tenants/vt/lib/bookstores.ts', 'BOOKSTORES'),
    tags: readArray(other, 'src/lib/book-event.ts', 'BOOK_REFS'),
  };
  const issues = differences(web, pluma);
  if (issues.length) {
    console.error(issues.join('\n'));
    process.exitCode = 1;
  } else console.log(`${web.stores.length} bookstores and ${new Set(web.tags).size} referral tags match.`);
}
