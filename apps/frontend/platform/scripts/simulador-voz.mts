/**
 * Gera com IA o audio das chamadas de voz do simulador.
 *
 *   pip install edge-tts   (7.4 ou mais recente; as antigas recebem 403)
 *   pnpm --filter platform exec tsx scripts/simulador-voz.mts            # so as que faltam
 *   pnpm --filter platform exec tsx scripts/simulador-voz.mts --forcar   # todas outra vez
 *
 * Os textos estao em src/simulador/falas.ts. Voz: pt-PT-RaquelNeural (a
 * pronuncia mais proxima da de Mocambique entre as disponiveis). Precisa de
 * internet: o edge-tts usa o servico de voz da Microsoft.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { todasAsFalas } from '../src/simulador/falas';

const VOZ = process.env.SIMULADOR_VOZ ?? 'pt-PT-RaquelNeural';
const EDGE_TTS = process.env.EDGE_TTS ?? 'edge-tts';
const DESTINO = path.join(import.meta.dirname, '../public/simulador/voz');
const forcar = process.argv.includes('--forcar');

function esperar(ms: number) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

mkdirSync(DESTINO, { recursive: true });

let geradas = 0;
for (const { chave, texto } of todasAsFalas()) {
  const ficheiro = path.join(DESTINO, `${chave}.mp3`);
  if (existsSync(ficheiro) && !forcar) continue;
  // O servico recusa pedidos seguidos (403): pausa e tenta outra vez.
  for (let tentativa = 1; ; tentativa += 1) {
    try {
      // Um pouco mais devagar: quem ouve pode ter dificuldade, e e ao telefone.
      execFileSync(EDGE_TTS, ['--voice', VOZ, '--rate=-8%', '--text', texto, '--write-media', ficheiro], {
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      break;
    } catch (erro) {
      rmSync(ficheiro, { force: true });
      if (tentativa === 5) throw erro;
      esperar(tentativa * 3000);
    }
  }
  esperar(800);
  geradas += 1;
  console.log(`${chave}.mp3`);
}

console.log(`\n${geradas} ficheiro(s) gerado(s) em public/simulador/voz.`);
