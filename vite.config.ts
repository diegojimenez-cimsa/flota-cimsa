import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Modos:
//  - (por defecto) build normal en dist/, para publicar en Netlify, Vercel o un servidor.
//  - single: todo en un solo dist-single/index.html, que se abre con doble clic.
//  - e2e: usa un Supabase simulado (e2e/mock-supabase.ts) para probar sin tocar la base real.
export default defineConfig(({ mode }) => ({
  plugins: [preact(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  base: './',
  build: { outDir: mode === 'single' ? 'dist-single' : mode === 'e2e' ? 'dist-e2e' : 'dist' },
  resolve: mode === 'e2e' ? { alias: { '@supabase/supabase-js': '/e2e/mock-supabase.ts' } } : {},
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}));
