// Re-exports everything server.js needs from the socket system.
// This is the single entry point that gets compiled by tsup into
// build/socket/index.js for production use.

export { initSocketIO, getIO, userSockets } from './index';
export { socketAuthMiddleware, registerPresence } from './auth';
export { registerFriendHandlers } from './handlers/friends';
export {
	registerGameHandlers,
	startGameFromMatch,
	notifyExpiredPlayers,
} from './handlers/game';
export { scanForMatches, removeExpired } from './game/MatchmakingQueue';
export { registerChatHandlers } from './handlers/chat';
