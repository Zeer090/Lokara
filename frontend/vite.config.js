import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('@fullcalendar')) return 'vendor-fullcalendar';
          if (id.includes('framer-motion') || id.includes('/motion/') || id.includes('gsap')) return 'vendor-motion';
          if (id.includes('@tanstack/react-query') || id.includes('axios') || id.includes('zod')) return 'vendor-data';
          if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
        },
      },
    },
  },
});
