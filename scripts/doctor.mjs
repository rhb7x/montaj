// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// Checks this computer. Installs nothing and changes nothing.
import { spawnSync } from 'node:child_process';
import { FFMPEG, FFPROBE, findBrowser, isWin } from './lib.mjs';

const has = (c, a = ['-version']) => { const r = spawnSync(c, a, { encoding: 'utf8' }); return r.status === 0 ? (r.stdout || r.stderr).split('\n')[0].trim() : null; };
let bad = 0;
const line = (ok, name, info, fix) => { if (!ok) bad++; console.log(`${ok ? 'OK     ' : 'MISSING'}  ${name}: ${ok ? info : fix}`); };

const major = Number(process.versions.node.split('.')[0]);
line(major >= 22, 'Node.js 22+', process.version, `found ${process.version}. Get the LTS version from https://nodejs.org`);
const fv = has(FFMPEG);
line(fv, 'ffmpeg', fv, isWin ? 'winget install Gyan.FFmpeg   (then reopen the terminal)' : process.platform === 'darwin' ? 'brew install ffmpeg' : 'sudo apt install ffmpeg');
line(has(FFPROBE), 'ffprobe', 'found', 'comes with ffmpeg');
const b = findBrowser();
line(b, 'Chrome or Edge', b, 'install Google Chrome, or set MONTAJ_BROWSER to the browser file');
const py = ['python', 'python3', 'py'].find((c) => has(c, ['-c', 'import faster_whisper']) !== null);
console.log(py ? `OK       word timing (optional): faster-whisper through "${py}"`
  : 'OPTIONAL word timing: faster-whisper is not installed. Captions still work from script.txt with estimated word times. For exact times: pip install faster-whisper');
console.log(bad ? `\nNOT READY: ${bad} thing(s) missing. Ask the user before installing anything.` : '\nREADY');
process.exit(bad ? 1 : 0);
