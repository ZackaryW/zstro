import { chmodSync, cpSync, statSync } from 'node:fs';

cpSync('src', 'dist', {
  recursive: true,
  filter: path => statSync(path).isDirectory() || /\.(astro|css)$/.test(path),
});
chmodSync('dist/cli.js', 0o755);
