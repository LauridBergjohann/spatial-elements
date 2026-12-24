import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import endpoint from './playwright.scene-endpoint-proof.config';
import motion from './playwright.source-dom-motion.config';
import performance from './playwright.staged-performance.config';

const port = Number(process.env.SPATIAL_E2E_PORT ?? 4174);
const baseURL = `http://127.0.0.1:${port}`;
// Development builds retain component boundaries that can affect binding cleanup order.
const serverMode = process.env.SPATIAL_E2E_DEV ? 'dev' : 'preview';
const vite = process.env.SPATIAL_CONSUMER_ROOT ? 'node_modules' : '../../node_modules';
const chrome = { browserName: 'chromium' as const, channel: process.env.SPATIAL_E2E_CHANNEL };
const proofs = [
	{ name: 'scene-endpoint', config: endpoint },
	{ name: 'source-motion', config: motion }
];

export default defineConfig({
	testDir: 'tests',
	testMatch: '**/*.e2e.ts',
	workers: 1,
	timeout: 90000,
	expect: { timeout: 30000 },
	use: { baseURL, viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure', reducedMotion: 'no-preference' },
	projects: [
		{ name: 'firefox-fallback', testMatch: '**/detail-stability.e2e.ts', grep: /GPU unavailable/, use: { browserName: 'firefox' } },
		{
			name: 'chrome', use: chrome,
			testIgnore: [...proofs, { config: performance }].flatMap(({ config }) => config.testMatch!)
		},
		// These proofs have independent Vite roots. The consumer preview cannot serve them.
		...proofs.map(({ name, config }) => ({
			name, testMatch: config.testMatch, timeout: config.timeout, use: { ...config.use, ...chrome }
		})),
		// Each measurement takes 20 fresh browser contexts, as in the standalone suite.
		{ name: 'staged-performance', testMatch: performance.testMatch, timeout: performance.timeout, use: { ...chrome, trace: 'off' } }
	],
	webServer: [
		{
			command: `node ${vite}/vite/bin/vite.js ${serverMode} --host 127.0.0.1 --port ${port}`,
			cwd: process.env.SPATIAL_CONSUMER_ROOT ?? fileURLToPath(new URL('./apps/tests/', import.meta.url)),
			url: baseURL, reuseExistingServer: false, timeout: 120000
		},
		...proofs.flatMap(({ config }) => config.webServer!)
	]
});
