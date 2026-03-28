import { db } from '$lib/server/db';
import { users, friendships, messages } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { emitToUser } from '$lib/server/socket/emitters';

const PIXIE_USERNAME = 'pixie';

let cachedPixieId: number | null = null;

/**
 * Get the Pixie system user's ID. Caches the result after first query.
 */
export async function getPixieUserId(): Promise<number> {
	if (cachedPixieId !== null) return cachedPixieId;

	const [pixie] = await db
		.select({ id: users.id })
		.from(users)
		.where(eq(users.username, PIXIE_USERNAME))
		.limit(1);

	if (!pixie) {
		throw new Error('Pixie system user not found. Run seed-pixie.sql first.');
	}

	cachedPixieId = pixie.id;
	return cachedPixieId;
}

/**
 * Check if a given user ID belongs to the Pixie system user.
 */
export async function isPixieUser(userId: number): Promise<boolean> {
	const pixieId = await getPixieUserId();
	return userId === pixieId;
}

/**
 * Create an accepted friendship between Pixie and a user.
 */
export async function befriendPixie(userId: number): Promise<void> {
	const pixieId = await getPixieUserId();

	await db.insert(friendships).values({
		user_id: pixieId,
		friend_id: userId,
		status: 'accepted',
	}).onConflictDoNothing();
}

/**
 * Send a message from Pixie to a user.
 * Saves to DB and delivers via websocket if the user is online.
 */
export async function sendPixieMessage(recipientId: number, content: string): Promise<void> {
	const pixieId = await getPixieUserId();

	const [msg] = await db.insert(messages).values({
		sender_id: pixieId,
		recipient_id: recipientId,
		type: 'chat',
		content,
	}).returning();

	// Deliver via websocket if user is online
	emitToUser(recipientId, 'chat:message', {
		id: msg.id,
		senderId: pixieId,
		senderUsername: PIXIE_USERNAME,
		senderAvatar: '/avatars/pixie.svg',
		recipientId,
		content: msg.content,
		createdAt: msg.created_at instanceof Date ? msg.created_at.toISOString() : String(msg.created_at),
		gameId: null,
	});
}
