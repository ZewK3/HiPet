// ==============================================
// CHAT ROUTES - Unified Chat System
// Supports: Private, Group, Support chats
// ==============================================

import { getDB } from '../utils/globals.js';
import { verifyJWTFromRequest } from '../utils/jwt.js';
import { 
    successResponse, 
    errorResponse, 
    unauthorizedResponse, 
    notFoundResponse,
    serverErrorResponse 
} from '../utils/responses.js';

export async function handleChat(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 3 && segments[2] === 'rooms') {
            return await getChatRooms(request);
        } else if (segments.length === 5 && segments[2] === 'rooms' && segments[4] === 'messages') {
            return await getChatMessages(request, segments[3]);
        } else if (segments.length === 3 && segments[2] === 'search') {
            return await searchConversations(request);
        } else if (segments.length === 4 && segments[2] === 'conversations' && segments[3] === 'find') {
            return await findConversation(request);
        }
    } else if (method === 'POST') {
        if (segments.length === 3 && segments[2] === 'rooms') {
            return await createChatRoom(request);
        } else if (segments.length === 5 && segments[2] === 'rooms' && segments[4] === 'messages') {
            return await sendMessage(request, segments[3]);
        } else if (segments.length === 5 && segments[2] === 'rooms' && segments[4] === 'read') {
            return await markAsRead(request, segments[3]);
        } else if (segments.length === 5 && segments[2] === 'conversations' && segments[4] === 'read') {
            return await markConversationAsRead(request, segments[3]);
        }
    }

    return errorResponse('Chat endpoint not found', 404);
}

/**
 * Get chat rooms for current user
 */
async function getChatRooms(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const chatType = url.searchParams.get('type'); // private, group, support

        const db = getDB();

        let query = `
            SELECT DISTINCT cr.*,
                   (SELECT content FROM chat_messages 
                    WHERE room_id = cr.room_id 
                    ORDER BY created_at DESC LIMIT 1) as last_message,
                   (SELECT created_at FROM chat_messages 
                    WHERE room_id = cr.room_id 
                    ORDER BY created_at DESC LIMIT 1) as last_message_time,
                   (SELECT COUNT(*) FROM chat_messages 
                    WHERE room_id = cr.room_id AND is_read = 0 AND sender_uuid != ?) as unread_count
            FROM chat_rooms cr
            WHERE cr.user_uuid = ?
        `;

        const params = [userData.uuid, userData.uuid];

        if (chatType) {
            query += ` AND cr.chat_type = ?`;
            params.push(chatType);
        }

        query += ` ORDER BY last_message_time DESC`;

        const roomsResult = await db.prepare(query).bind(...params).all();
        const rooms = roomsResult.results || [];

        // Get other participant info for private chats
        for (const room of rooms) {
            if (room.chat_type === 'private' && room.other_user_uuid) {
                const otherUser = await db.prepare(`
                    SELECT uuid, name, avatar_url FROM users WHERE uuid = ?
                `).bind(room.other_user_uuid).first();
                
                room.other_user = otherUser;
            }
        }

        return successResponse({ rooms });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy danh sách chat');
    }
}

/**
 * Get messages in a chat room
 */
async function getChatMessages(request, roomId) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const limit = parseInt(url.searchParams.get('limit') || '50');
        const before = url.searchParams.get('before'); // UUID for pagination

        const db = getDB();

        // Verify room access
        const room = await db.prepare(`
            SELECT * FROM chat_rooms WHERE room_id = ? AND user_uuid = ?
        `).bind(roomId, userData.uuid).first();

        if (!room) {
            return notFoundResponse('Không tìm thấy phòng chat');
        }

        let query = `
            SELECT cm.*, u.name as sender_name, u.avatar_url as sender_avatar
            FROM chat_messages cm
            JOIN users u ON cm.sender_uuid = u.uuid
            WHERE cm.room_id = ?
        `;
        
        const params = [roomId];

        if (before) {
            query += ` AND cm.created_at < (SELECT created_at FROM chat_messages WHERE uuid = ?)`;
            params.push(before);
        }

        query += ` ORDER BY cm.created_at DESC LIMIT ?`;
        params.push(limit);

        const messagesResult = await db.prepare(query).bind(...params).all();
        const messages = (messagesResult.results || []).reverse(); // Oldest first

        return successResponse({ messages, room });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy tin nhắn');
    }
}

/**
 * Create new chat room
 */
async function createChatRoom(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const data = await request.json();
        const { chat_type, other_user_uuid, room_name } = data;

        if (!chat_type || !['private', 'group', 'support'].includes(chat_type)) {
            return errorResponse('Loại chat không hợp lệ', 400);
        }

        const db = getDB();

        // For private chat, check if room already exists
        if (chat_type === 'private') {
            if (!other_user_uuid) {
                return errorResponse('Thiếu thông tin người nhận', 400);
            }

            const existingRoom = await db.prepare(`
                SELECT room_id FROM chat_rooms 
                WHERE chat_type = 'private' 
                AND ((user_uuid = ? AND other_user_uuid = ?) 
                     OR (user_uuid = ? AND other_user_uuid = ?))
                LIMIT 1
            `).bind(userData.uuid, other_user_uuid, other_user_uuid, userData.uuid).first();

            if (existingRoom) {
                return successResponse({ 
                    room_id: existingRoom.room_id,
                    existing: true 
                });
            }
        }

        // Generate room_id (timestamp + random)
        const room_id = `room_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

        // Create room for current user
        await db.prepare(`
            INSERT INTO chat_rooms (user_uuid, room_id, chat_type, other_user_uuid, room_name)
            VALUES (?, ?, ?, ?, ?)
        `).bind(
            userData.uuid, 
            room_id, 
            chat_type, 
            other_user_uuid || null,
            room_name || null
        ).run();

        // For private chat, create room for other user too
        if (chat_type === 'private' && other_user_uuid) {
            await db.prepare(`
                INSERT INTO chat_rooms (user_uuid, room_id, chat_type, other_user_uuid, room_name)
                VALUES (?, ?, ?, ?, ?)
            `).bind(
                other_user_uuid, 
                room_id, 
                chat_type, 
                userData.uuid,
                room_name || null
            ).run();
        }

        return successResponse({ 
            room_id,
            existing: false 
        }, 'Tạo phòng chat thành công', 201);

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi tạo phòng chat');
    }
}

/**
 * Send message
 */
async function sendMessage(request, roomId) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const data = await request.json();
        const { content, message_type = 'text' } = data;

        if (!content) {
            return errorResponse('Nội dung tin nhắn không được để trống', 400);
        }

        const db = getDB();

        // Verify room access
        const room = await db.prepare(`
            SELECT * FROM chat_rooms WHERE room_id = ? AND user_uuid = ?
        `).bind(roomId, userData.uuid).first();

        if (!room) {
            return notFoundResponse('Không tìm thấy phòng chat');
        }

        // Insert message
        const message = await db.prepare(`
            INSERT INTO chat_messages (sender_uuid, room_id, content, message_type, chat_type)
            VALUES (?, ?, ?, ?, ?)
            RETURNING uuid, sender_uuid, room_id, content, message_type, chat_type, is_read, created_at
        `).bind(
            userData.uuid,
            roomId,
            content,
            message_type,
            room.chat_type
        ).first();

        return successResponse({ 
            message 
        }, 'Gửi tin nhắn thành công', 201);

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi gửi tin nhắn');
    }
}

/**
 * Mark messages as read in a room
 */
async function markAsRead(request, roomId) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        // Mark all messages in room as read (except own messages)
        await db.prepare(`
            UPDATE chat_messages 
            SET is_read = 1 
            WHERE room_id = ? AND sender_uuid != ? AND is_read = 0
        `).bind(roomId, userData.uuid).run();

        return successResponse(null, 'Đã đánh dấu đã đọc');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi đánh dấu đã đọc');
    }
}

/**
 * Mark conversation as read (alias for markAsRead)
 */
async function markConversationAsRead(request, conversationId) {
    return await markAsRead(request, conversationId);
}

/**
 * Find conversation between two users
 */
async function findConversation(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const otherUserUuid = url.searchParams.get('other_user_uuid');

        if (!otherUserUuid) {
            return errorResponse('Thiếu thông tin người dùng', 400);
        }

        const db = getDB();

        const room = await db.prepare(`
            SELECT room_id FROM chat_rooms 
            WHERE chat_type = 'private' 
            AND ((user_uuid = ? AND other_user_uuid = ?) 
                 OR (user_uuid = ? AND other_user_uuid = ?))
            LIMIT 1
        `).bind(userData.uuid, otherUserUuid, otherUserUuid, userData.uuid).first();

        if (room) {
            return successResponse({ 
                room_id: room.room_id,
                exists: true 
            });
        } else {
            return successResponse({ 
                exists: false 
            });
        }

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi tìm cuộc trò chuyện');
    }
}

/**
 * Search conversations
 */
async function searchConversations(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const query = url.searchParams.get('q');

        if (!query) {
            return errorResponse('Thiếu từ khóa tìm kiếm', 400);
        }

        const db = getDB();

        const roomsResult = await db.prepare(`
            SELECT DISTINCT cr.*
            FROM chat_rooms cr
            LEFT JOIN chat_messages cm ON cr.room_id = cm.room_id
            WHERE cr.user_uuid = ?
            AND (cm.content LIKE ? OR cr.room_name LIKE ?)
            ORDER BY cm.created_at DESC
            LIMIT 20
        `).bind(userData.uuid, `%${query}%`, `%${query}%`).all();

        return successResponse({
            rooms: roomsResult.results || []
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi tìm kiếm');
    }
}
