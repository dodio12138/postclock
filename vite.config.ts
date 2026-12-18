import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// base './' so the build works under a GitHub Pages sub-path.
export default defineConfig({
  base: './',
  plugins: [
    {
      // The "no data yet" link points at the contribution guide, so ship it with the site.
      name: 'copy-contributing',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'CONTRIBUTING.md', source: readFileSync('CONTRIBUTING.md', 'utf8') });
      },
    },
  ],
});
