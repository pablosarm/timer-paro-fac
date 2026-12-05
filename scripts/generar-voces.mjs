#!/usr/bin/env node
/* Genera las voces guía (assets/voz/*.mp3) con ElevenLabs a partir de scripts/voces.json.
   Uso: node scripts/generar-voces.mjs --env /ruta/al/.env   (o con ELEVENLABS_API_KEY en el entorno)
   Solo pide audio de las frases que faltan o cambiaron (no gasta créditos de más).
   La clave nunca se imprime. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(path.join(root, 'scripts/voces.json'), 'utf8'));
const outDir = path.join(root, 'assets/voz');
mkdirSync(outDir, { recursive: true });

const i = process.argv.indexOf('--env');
if (i > -1) {
  for (const line of readFileSync(process.argv[i + 1], 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const key = process.env.ELEVENLABS_API_KEY?.trim();
if (!key) { console.error('Falta ELEVENLABS_API_KEY (usá --env /ruta/.env)'); process.exit(1); }

const hashPath = path.join(outDir, '.hashes.json');
const hashes = existsSync(hashPath) ? JSON.parse(readFileSync(hashPath, 'utf8')) : {};
let nuevas = 0, chars = 0;
for (const [id, texto] of Object.entries(cfg.frases)) {
  const h = createHash('sha256').update(`${cfg.voz}|${cfg.modelo}|${texto}`).digest('hex').slice(0, 16);
  const mp3 = path.join(outDir, `${id}.mp3`);
  if (hashes[id] === h && existsSync(mp3)) continue;
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${cfg.voz}?output_format=mp3_22050_32`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: texto, model_id: cfg.modelo,
      voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: 0.95 } }),
  });
  if (!res.ok) { console.error(`✗ ${id}: ElevenLabs respondió ${res.status} ${(await res.text()).slice(0, 200)}`); process.exit(1); }
  writeFileSync(mp3, Buffer.from(await res.arrayBuffer()));
  hashes[id] = h; nuevas++; chars += texto.length;
  console.log(`✓ ${id}`);
}
writeFileSync(hashPath, JSON.stringify(hashes, null, 1));
writeFileSync(path.join(outDir, 'voces.json'), JSON.stringify({ ids: Object.keys(cfg.frases) }));
console.log(`${nuevas} frases nuevas (${chars} caracteres). Total: ${Object.keys(cfg.frases).length}.`);
