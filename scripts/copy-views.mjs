import { chmodSync, cpSync, statSync } from 'node:fs';

cpSync('src', 'dist', {
  recursive: true,
  filter: path => statSync(path).isDirectory() || /\.(astro|css)$/.test(path),
});
cpSync('src/gitops/zstro-ingest.yml', 'dist/gitops/zstro-ingest.yml');
chmodSync('dist/cli.js', 0o755);
