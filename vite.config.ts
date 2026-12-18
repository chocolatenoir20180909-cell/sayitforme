import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { SUPPORT_EMAIL } from './src/config';

/** Injects the shared SUPPORT_EMAIL constant into every HTML page at dev/build time. */
const injectSupportEmail = () => ({
  name: 'inject-support-email',
  transformIndexHtml(html: string) {
    return html.split('__SUPPORT_EMAIL__').join(SUPPORT_EMAIL);
  },
});

export default defineConfig({
  plugins: [react(), injectSupportEmail()],
  server: {
    port: 5173,
    host: true
  },
  preview: {
    host: true,
    allowedHosts: true
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        privacy: 'privacy.html',
        terms: 'terms.html',
      },
    },
  },
});
