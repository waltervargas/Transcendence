// Shim for $app/environment used by auth/lucia.ts
// In the socket bundle, we always run in production mode
export const dev = false;
export const building = false;
export const version = '';
