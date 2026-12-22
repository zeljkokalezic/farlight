import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({ base: './', plugins: [viteSingleFile()], build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 1e8 } , server:{port:5173}});
