import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `base: './'` keeps asset URLs relative so the build works under any
// GitLab Pages sub-path (https://<namespace>.gitlab.io/<project>/).
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    chunkSizeWarningLimit: 1000,
  },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
}));
