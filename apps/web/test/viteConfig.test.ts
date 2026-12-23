import { describe, expect, it } from 'vitest';
import viteConfig from '../vite.config.js';

describe('Vite Dev-Server Filesystem Isolation', () => {
  it('denies serving environment files, logs, caches, server dist, and sqlite databases without blocking /@vite/client', () => {
    const deny = viteConfig.server?.fs?.deny ?? [];
    expect(deny).toContain('.env');
    expect(deny).toContain('**/.gev-logs/**');
    expect(deny).toContain('**/.gev-cache/**');
    expect(deny).toContain('**/apps/server/dist/**');
    expect(deny).toContain('**/*.db');
    // Broad '**/dist/**' blocks Vite's own node_modules/vite/dist/client/client.mjs (/@vite/client -> 404 white screen)
    expect(deny).not.toContain('**/dist/**');
  });
});
