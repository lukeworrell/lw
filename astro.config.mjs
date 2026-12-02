// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  vite: {
    server: {
      // Dev-only: lets a temporary tunnel (localtunnel, ngrok, etc.) reach
      // this dev server under its own random hostname, which Vite's
      // DNS-rebinding guard otherwise rejects by default. Never affects
      // `astro build`/the deployed site — this only runs in `astro dev`.
      allowedHosts: true,
    },
  },
});
