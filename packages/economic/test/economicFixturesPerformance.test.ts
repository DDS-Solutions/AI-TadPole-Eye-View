import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseEconomicFixtureDataset, parseOsmCommercialPoiFixture } from '../src/fixtureParser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const fixturesRoot = path.resolve(__dirname, '../../../fixtures');

function loadFixtureJson(fileName: string): string {
  const filePath = path.join(fixturesRoot, fileName);
  return fs.readFileSync(filePath, 'utf8');
}

describe('Performance Threshold: Parsing Latency (Task 8.3)', () => {
  const fixtureNames = [
    'census-acs-synthetic-v1.json',
    'census-cbp-zbp-synthetic-v1.json',
    'bls-oews-synthetic-v1.json',
    'bls-lau-synthetic-v1.json',
    'fema-nri-synthetic-v1.json',
    'fema-nfhl-synthetic-v1.json',
    'osm-commercial-synthetic-v1.json',
    'osm-commercial-evidence-synthetic-v1.json',
  ] as const;

  const batchSize = 25;
  const batchCount = 30;

  it.each(fixtureNames)(
    'proves fixture parsing p95 latency is < 10ms for %s',
    (fileName) => {
      const raw = loadFixtureJson(fileName);
      const parseFn =
        fileName === 'osm-commercial-synthetic-v1.json'
          ? parseOsmCommercialPoiFixture
          : parseEconomicFixtureDataset;

      // Warm-up: 15 iterations for V8 TurboFan tier-up compilation and schema/regex caching
      for (let w = 0; w < 15; w++) {
        parseFn(raw);
      }

      const latencies: number[] = [];
      for (let b = 0; b < batchCount; b++) {
        const start = performance.now();
        for (let j = 0; j < batchSize; j++) {
          parseFn(raw);
        }
        const end = performance.now();
        latencies.push((end - start) / batchSize);
      }

      latencies.sort((a, b) => a - b);
      const p50 = latencies[Math.floor(batchCount * 0.5)] ?? 0;
      const p95Index = Math.floor(batchCount * 0.95);
      const p95Latency = latencies[p95Index] ?? 0;

      console.log(
        `[BENCHMARK] ${fileName} (batches=${batchCount}, batchSize=${batchSize}): p50=${p50.toFixed(3)}ms, p95=${p95Latency.toFixed(3)}ms`
      );

      expect(
        p95Latency,
        `P95 parse latency for ${fileName} (${p95Latency.toFixed(2)}ms) must be strictly less than 10ms`
      ).toBeLessThan(10);
    },
    30_000
  );
});
