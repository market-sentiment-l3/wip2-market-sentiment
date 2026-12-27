import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Nur für "npm run dev": Die Anmeldung von Azure Static Web Apps gibt es lokal nicht. Damit alle Seiten trotzdem
// nutzbar sind, gilt hier immer diese Testperson als angemeldet. Im Build für Azure ist das nicht enthalten.
// Den echten Ablauf mit Login-Seite testet man mit dem Emulator, siehe docs/MS-33.md.
const testperson = {
  identityProvider: 'aad', userId: 'lokal', userDetails: 'lokal@example.org', userRoles: ['anonymous', 'authenticated'],
};

const lokaleAnmeldung = {
  name: 'lokale-anmeldung',
  configureServer(server) {
    server.middlewares.use('/.auth', (req, res) => {
      if (req.url.startsWith('/me')) {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ clientPrincipal: testperson }));
      } else {
        res.writeHead(302, { Location: req.url.startsWith('/logout') ? '/login' : '/' }).end();
      }
    });
  },
};

export default defineConfig({
  plugins: [react(), lokaleAnmeldung],
  server: {
    // Lokal laufen die Azure Functions auf Port 7071 (cd api && npm start)
    proxy: {
      '/api': {
        target: 'http://localhost:7071',
        headers: { 'x-ms-client-principal': Buffer.from(JSON.stringify(testperson)).toString('base64') },
      },
    },
  },
});
