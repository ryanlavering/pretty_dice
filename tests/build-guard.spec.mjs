// PD-222: the static build refuses a multi-declarator `export const A=.., B=..` (the bundlers export only the first name; the rest were silently undefined in the artifact).
import { test, expect } from '@playwright/test';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
test('@quick build guard: the repo has no multi-declarator exports', () => {
  expect(execFileSync('python3', ['scripts/build-static.py', '--check-exports'], { cwd: root }).toString()).toContain('no multi-declarator');
});
test('@quick build guard: a multi-declarator export fails the check with file:line', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pd-guard-')); mkdirSync(path.join(dir, 'scripts')); mkdirSync(path.join(dir, 'src')); mkdirSync(path.join(dir, 'games'));
  cpSync(path.join(root, 'scripts/build-static.py'), path.join(dir, 'scripts/build-static.py'));
  writeFileSync(path.join(dir, 'src/bad.js'), "export const OK = 1;\nexport const A = .5, B = (x, y) => x;\n");
  const r = spawnSync('python3', ['scripts/build-static.py', '--check-exports'], { cwd: dir });
  expect(r.status).toBe(1); expect(r.stdout.toString()).toContain('src/bad.js:2');
  writeFileSync(path.join(dir, 'src/bad.js'), "export const OK = 1;\nexport const F = (x, y) => [x, y], str = 'a, b = c';\nexport const G = f(1, 2);\n");   // a comma inside brackets or a string is fine; the second name after a top-level comma is not
  const r2 = spawnSync('python3', ['scripts/build-static.py', '--check-exports'], { cwd: dir }); expect(r2.stdout.toString()).toContain('src/bad.js:2');
  writeFileSync(path.join(dir, 'src/bad.js'), "export const OK = 1;\nexport const F = (x, y) => [x, y];\nexport const G = f(1, 2);\n"); expect(spawnSync('python3', ['scripts/build-static.py', '--check-exports'], { cwd: dir }).status).toBe(0);
});
