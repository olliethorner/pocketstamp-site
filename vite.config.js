import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'
import { productionBuildGuard } from './release/production-build.mjs'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const API_BASE_URL = 'https://pocketstamp-wallet-backend-production.up.railway.app'

function getBackendErrorMessage(text) {
  try {
    const payload = text ? JSON.parse(text) : null
    return payload?.error || payload?.message || ''
  } catch {
    return text.trim()
  }
}

function demoCreateMiddleware() {
  return {
    name: 'pocketstamp-demo-create-middleware',
    configureServer(server) {
      server.middlewares.use('/demo/pocket-stamp-demo/create', async (request, response) => {
        if (request.method !== 'POST') {
          response.statusCode = 405
          response.setHeader('Allow', 'POST')
          response.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }

        try {
          const chunks = []

          for await (const chunk of request) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
          }

          const createResponse = await fetch(`${API_BASE_URL}/join/pocket-stamp-demo`, {
            method: 'POST',
            headers: {
              'Content-Type': request.headers['content-type'] || 'application/x-www-form-urlencoded',
            },
            body: Buffer.concat(chunks).toString('utf8'),
            redirect: 'manual',
          })
          const location = createResponse.headers.get('location')

          if (!createResponse.ok) {
            const responseText = await createResponse.text()
            response.statusCode = createResponse.status
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify({
              error: getBackendErrorMessage(responseText) || 'Unable to create the demo Wallet card.',
            }))
            return
          }

          if (!location) {
            response.statusCode = 502
            response.end(JSON.stringify({ error: 'Demo card was created, but no success URL was returned.' }))
            return
          }

          const successUrl = new URL(location, API_BASE_URL).toString()
          const successResponse = await fetch(successUrl)
          const successHtml = await successResponse.text()
          const passHref = successHtml.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>\s*Add Demo Card to Apple Wallet\s*<\/a>/i)?.[1]

          if (!passHref) {
            response.statusCode = 502
            response.end(JSON.stringify({ error: 'Demo card was created, but no Wallet pass URL was found.' }))
            return
          }

          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({
            successUrl,
            passUrl: new URL(passHref, API_BASE_URL).toString(),
          }))
        } catch (error) {
          response.statusCode = 500
          response.end(JSON.stringify({ error: error.message || 'Unable to create the demo Wallet card.' }))
        }
      })
    },
  }
}

export default defineConfig(({ command, mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const releaseGuard = productionBuildGuard({ command, mode, root, resolved: loadEnv(mode, root, 'VITE_') });
  return {
  worker: { format: 'es' },
  plugins: [react(), tailwindcss(), demoCreateMiddleware(), releaseGuard].filter(Boolean),
  // WebKit can retain failed modulepreload entries across document reloads
  // (WebKit 270357). Native imports remain split and CSS is still preloaded;
  // avoiding JS module preloads lets the existing Reload page recovery retry.
  build: { modulePreload: false },
  server: {
    proxy: {
      // Customer-card tests must never fall back to production Join/pass handlers.
      '^/join/(?!pocket-stamp-demo(?:[/?]|$))[^/?]+(?:/(?:success|google-save-link|verify))?(?:[?]|$)': {
        target: /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.ONBOARDING_TEST_BACKEND || '') ? process.env.ONBOARDING_TEST_BACKEND : 'http://127.0.0.1:1',
        changeOrigin: true,
      },
      '^/pass/[^/?]+(?:[?]|$)': {
        target: /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.ONBOARDING_TEST_BACKEND || '') ? process.env.ONBOARDING_TEST_BACKEND : 'http://127.0.0.1:1',
        changeOrigin: true,
      },
      '/legal/us': { target: /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.ONBOARDING_TEST_BACKEND || '') ? process.env.ONBOARDING_TEST_BACKEND : API_BASE_URL, changeOrigin: true },
      '^/api/merchant/(?:activation|counter-devices)(?:/|$)': { target: /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.ONBOARDING_TEST_BACKEND || '') ? process.env.ONBOARDING_TEST_BACKEND : 'http://127.0.0.1:1', changeOrigin: true },
      '/api/merchant/customer-setup': { target: /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.ONBOARDING_TEST_BACKEND || '') ? process.env.ONBOARDING_TEST_BACKEND : 'http://127.0.0.1:1', changeOrigin: true },
      '/api/merchant/scanner': /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.ONBOARDING_TEST_BACKEND || '') ? process.env.ONBOARDING_TEST_BACKEND : API_BASE_URL,
      '^/api/(?:auth/(?:login|me|refresh|logout)$|merchant/(?:dashboard/summary|activity|customers|reminders/summary|campaigns)(?:[?]|$))': {
        target: /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.ONBOARDING_TEST_BACKEND || '') ? process.env.ONBOARDING_TEST_BACKEND : 'http://127.0.0.1:1',
        changeOrigin: true,
      },
      // Controlled development only: fail closed unless an explicit loopback backend is supplied.
      '^/api/onboarding/(?:drafts(?:/|$)|purchases/(?:current|[a-fA-F0-9-]{36}(?:/(?:checkout|payment|introductory-offer(?:/accept)?|provisioning(?:/(?:assets|activation))?))?)/?$)': {
        target: /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.ONBOARDING_TEST_BACKEND || '') ? process.env.ONBOARDING_TEST_BACKEND : 'http://127.0.0.1:1',
        changeOrigin: true,
      },
      '^/legal/merchant-agreements/[a-zA-Z0-9_-]+\\.(pdf|html|txt)$': {
        target: /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.ONBOARDING_TEST_BACKEND || '') ? process.env.ONBOARDING_TEST_BACKEND : 'http://127.0.0.1:1',
        changeOrigin: true,
      },
    },
  },
  };
})
