import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Relative Basis: läuft unter pechnoir.github.io/archive-library/ genauso wie lokal
export default defineConfig({ base: './', plugins: [react()] });
