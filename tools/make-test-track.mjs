// Rebuilds mic-test/test-track.wav:  node tools/make-test-track.mjs
import { writeFileSync } from 'node:fs';
import { buildTrack } from '../mic-test/signal.js';
import { wav } from './wav.mjs';
writeFileSync(new URL('../mic-test/test-track.wav', import.meta.url), wav(buildTrack(48000), 48000));
