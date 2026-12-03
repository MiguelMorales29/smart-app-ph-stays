import { spawnSync } from 'node:child_process';

import { createSerwistRoute } from '@serwist/turbopack';
import { cacheLife } from 'next/cache';

// The worker's revision follows this commit, so guests see "New version ready" only for a new build.
function buildRevision(): string {
  const git = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf-8' });
  if (git.status === 0 && git.stdout) return git.stdout.trim();
  return process.env.VERCEL_GIT_COMMIT_SHA ?? 'local';
}

const serwist = createSerwistRoute({
  swSrc: 'src/app/sw.ts',
  useNativeEsbuild: true,
  // Saved up front: only scripts and styles; photos and pages are saved as they are used.
  globPatterns: ['.next/static/**/*.{js,css}'],
  additionalPrecacheEntries: [{ url: '/~offline', revision: buildRevision() }],
});

interface SerwistContext {
  readonly params: Promise<{ readonly path: string }>;
}

// Built once per deploy (Cache Components has no segment config; esbuild's async work is cached).
async function builtFile(path: string): Promise<{ body: string; type: string } | null> {
  'use cache';
  cacheLife('max');
  const response = await serwist.GET(new Request(`https://local/serwist/${path}`), {
    params: Promise.resolve({ path }),
  });
  const body = await response.text();
  if (!body) return null;
  return { body, type: response.headers.get('Content-Type') ?? 'application/javascript' };
}

export const { generateStaticParams } = serwist;

export async function GET(_request: Request, { params }: SerwistContext): Promise<Response> {
  const { path } = await params;
  const file = await builtFile(path);
  if (!file) return new Response(null, { status: 404 });
  return new Response(file.body, {
    headers: {
      'Content-Type': file.type,
      'Service-Worker-Allowed': '/',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
}
