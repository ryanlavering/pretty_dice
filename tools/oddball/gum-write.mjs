// Writes GUM.gum7 (dual points of the 7 planes) into src/oddball.js. Usage: node tools/oddball/gum-write.mjs <b deg> <d0> <dA> [dB=1]
import { readFileSync, writeFileSync } from 'node:fs';
import { c3Points } from './gum.mjs';
const [b, d0, dA, dB = 1] = process.argv.slice(2).map(Number), dirs = c3Points(77.87, b, 60), d = [d0, dA, dA, dA, dB, dB, dB], Q = 8192;
const a = new Int16Array(21); dirs.forEach((n, i) => n.forEach((x, k) => { a[3 * i + k] = Math.round(x / d[i] * Q); }));
const b64 = Buffer.from(a.buffer).toString('base64'), f = new URL('../../src/oddball.js', import.meta.url).pathname, s = readFileSync(f, 'utf8');
writeFileSync(f, s.replace(/export const GUM=\{gum7:'[^']*'\};/, `export const GUM={gum7:'${b64}'};`)); console.log('gum7', b64);
