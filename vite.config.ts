import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `SINGLE=1 vite build` writes one self-contained HTML file; the normal build is for web hosting.
const single = !!process.env.SINGLE;
export default defineConfig({
  base: './',
  plugins: single ? [viteSingleFile()] : [],
  build: { target: 'es2022', outDir: single ? 'dist-single' : 'dist', chunkSizeWarningLimit: 1500 },
});
