import { defineConfig } from 'vite';

// The proof imports workspace sources by absolute URL. Avoid crawling every built
// website and Playwright artifact below the workspace root to discover those imports.
export default defineConfig({
	optimizeDeps: { entries: ['tests/fixtures/source-dom-motion/index.html'] },
	server: { watch: null }
});
