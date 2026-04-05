import { defineConfig } from 'tsup';
import { resolve } from 'path';

export default defineConfig({
	entry: ['src/lib/server/socket/entry.ts'],
	outDir: 'build/socket',
	format: ['esm'],
	target: 'node22',
	platform: 'node',
	splitting: false,
	bundle: true,
	sourcemap: true,
	clean: true,

	esbuildOptions(options) {
		// Resolve SvelteKit's $lib alias
		options.alias = {
			'$lib': resolve('src/lib'),
			// Shim SvelteKit-specific modules that can't exist outside the framework
			'$env/dynamic/private': resolve('src/lib/server/socket/shims/env.ts'),
			'$app/environment': resolve('src/lib/server/socket/shims/app-environment.ts'),
		};
	},

	// Keep runtime dependencies external — they exist in node_modules at runtime
	external: [
		'socket.io',
		'postgres',
		'drizzle-orm',
		'drizzle-orm/pg-core',
		'pino',
		'pino-pretty',
		'@node-rs/argon2',
		'lucia',
		'@lucia-auth/adapter-drizzle',
	],
});
