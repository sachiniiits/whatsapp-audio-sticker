// Phase 2: run the media pipeline on a local file without touching WhatsApp.
//   npm run cli:convert -- path/to/video.mp4 [outDir]
import path from 'node:path';
import { convertToSoundSticker } from '../src/media.js';
import { parseArgs } from './_cli.js';

const { positional } = parseArgs();
const [input, outDir = path.join(process.cwd(), 'out')] = positional;
if (!input) {
  console.error('Usage: npm run cli:convert -- <video> [outDir]');
  process.exit(1);
}
const started = Date.now();
try {
  const result = await convertToSoundSticker(path.resolve(input), path.resolve(outDir), {
    onProgress: (stage, pct, msg) => msg && console.log(`[${String(pct).padStart(3)}%] ${msg}`),
  });
  console.log(JSON.stringify({ ...result, ms: Date.now() - started }, null, 2));
} catch (err) {
  console.error(`Failed: ${err.message}`);
  process.exit(1);
}
