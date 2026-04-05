import { createServer } from 'http';
import { createReadStream } from 'fs';
import { stat } from 'fs/promises';
import { join, extname } from 'path';
import { handler } from './build/handler.js';
import {
	initSocketIO,
	userSockets,
	socketAuthMiddleware,
	registerPresence,
	registerFriendHandlers,
	registerGameHandlers,
	startGameFromMatch,
	notifyExpiredPlayers,
	scanForMatches,
	removeExpired,
	registerChatHandlers,
} from './build/socket/entry.js';
import pino from 'pino';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const socketLog = logger.child({ component: 'socket.io' });
const serverLog = logger.child({ component: 'server' });

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

// ── Static file handler for runtime-uploaded avatars ─────────────
const __dirname = import.meta.dirname ?? import.meta.url.replace('file://', '').replace(/\/[^/]*$/, '');
const uploadsDir = join(__dirname, 'build', 'client', 'avatars', 'uploads');

const MIME_TYPES = {
	'.webp': 'image/webp',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
};

function uploadsHandler(req, res, next) {
	if (!req.url.startsWith('/avatars/uploads/')) return next();

	const filename = req.url.slice('/avatars/uploads/'.length).split('?')[0];
	if (filename.includes('..') || filename.includes('/')) return next();

	const filepath = join(uploadsDir, filename);
	const ext = extname(filename).toLowerCase();
	const mime = MIME_TYPES[ext];

	if (!mime) return next();

	stat(filepath).then((info) => {
		res.writeHead(200, {
			'Content-Type': mime,
			'Content-Length': info.size,
			'Cache-Control': 'public, max-age=31536000, immutable',
		});
		createReadStream(filepath).pipe(res);
	}).catch(() => next());
}

// ── HTTP server (SvelteKit + uploads) ────────────────────────────
const httpServer = createServer((req, res) => {
	uploadsHandler(req, res, () => handler(req, res));
});

// ── Socket.IO — uses the same TypeScript handlers as dev ─────────
const io = initSocketIO(httpServer);
io.use(socketAuthMiddleware);

io.on('connection', (socket) => {
	socketLog.info({ userId: socket.data.userId, socketId: socket.id }, 'User connected');

	registerPresence(socket);
	registerFriendHandlers(socket);
	registerGameHandlers(socket);
	registerChatHandlers(socket);

	socket.on('disconnect', () => {
		socketLog.info({ userId: socket.data.userId, socketId: socket.id }, 'User disconnected');
	});
});

// Expose to SvelteKit server code (emitters.ts uses these in production)
globalThis.__userSockets = userSockets;
globalThis.__socketIO = io;

// ── Periodic tasks ───────────────────────────────────────────────
// Scan matchmaking queue for compatible pairs every 10 seconds
setInterval(() => {
	const matches = scanForMatches();
	for (const match of matches) {
		startGameFromMatch(match);
	}
}, 10000);

// Remove expired queue entries every 30 seconds
setInterval(() => {
	const expired = removeExpired();
	if (expired.length > 0) {
		notifyExpiredPlayers(expired);
	}
}, 30000);

// ── Start listening ──────────────────────────────────────────────
httpServer.listen(PORT, HOST, () => {
	serverLog.info({ host: HOST, port: PORT }, `Listening on http://${HOST}:${PORT}`);
	socketLog.info('Socket.IO attached to production server');
});
