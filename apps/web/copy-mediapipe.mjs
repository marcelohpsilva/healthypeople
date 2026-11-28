// Copia o runtime WASM do MediaPipe para public/ (servido pelo próprio app, sem CDN).
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const candidates = ['./node_modules', '../../node_modules'].map((d) => new URL(`${d}/@mediapipe/tasks-vision/wasm`, import.meta.url).pathname);
const src = candidates.find((c) => existsSync(c));
if (!src) throw new Error('@mediapipe/tasks-vision não instalado');
const dst = new URL('./public/mediapipe/', import.meta.url).pathname;
if (!existsSync(dst)) mkdirSync(dst, { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) cpSync(join(src, f), join(dst, f));
console.log('mediapipe wasm copiado');
