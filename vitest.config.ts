import { defineConfig } from 'vitest/config';
export default defineConfig({
	// Node tests import shared website data without loading SvelteKit's virtual $app/tsconfig.
	tsconfig: './tsconfig.base.json',
	test: {
		include: ['packages/core/src/**/*.{spec,test}.ts', 'tooling/**/*.spec.ts'],
		// Asset integrity checks and isolated TypeScript fixtures share disk/CPU.
		// Bound concurrency so a large host CPU count cannot starve their deadlines.
		maxWorkers: 4,
		environment: 'node'
	}
});
