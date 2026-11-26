import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// relative base so the build works under https://<user>.github.io/linear-gradient-helper/
export default defineConfig({ base: './', plugins: [react()] });
