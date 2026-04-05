// Shim for $env/dynamic/private used by db/index.ts
// In production, environment variables come directly from process.env
export const env = new Proxy({} as Record<string, string | undefined>, {
	get: (_target, prop: string) => process.env[prop],
});
