// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// node new.mjs <folder> [--style reference/style.json] [--voice file] [--size reel|post|wide] [--seconds 20]
import fs from 'node:fs';
import path from 'node:path';
import { args, die, probe, r2, readJson, SKILL, writeJson } from './lib.mjs';
const a = args(), dir = path.resolve(a._[0] || die('usage: node new.mjs <folder>'));
if (fs.existsSync(path.join(dir, 'project.json'))) die('this folder already holds a project: ' + dir);
fs.mkdirSync(dir, { recursive: true }); fs.cpSync(path.join(SKILL, 'template'), dir, { recursive: true });
const p = readJson(path.join(dir, 'project.json')); p.name = path.basename(dir); [p.width, p.height] = { reel: [1080, 1920], post: [1080, 1350], wide: [1920, 1080] }[a.size || 'reel'] || die('--size is reel, post or wide');
if (a.style) fs.copyFileSync(path.resolve(a.style), path.join(dir, 'style.json'));
if (a.voice) { const v = path.resolve(a.voice), n = 'voice' + path.extname(v); fs.copyFileSync(v, path.join(dir, n)); p.voice = n; p.duration = r2(probe(v).duration + 0.4); }
if (a.seconds) p.duration = Number(a.seconds);
writeJson(path.join(dir, 'project.json'), p); console.log(`Project ready: ${dir}\nLength ${p.duration}s, ${p.width}x${p.height}. Write script.txt, then scenes.js.`);
