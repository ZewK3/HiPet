// ==============================================
// NOTIFICATIONS ROUTES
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

export async function handleNotifications(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 2) {
            return await getNotifications(request);
        } else if (segments.length === 3 && segments[2] === 'unread-count') {
            return await getUnreadCount(request);
        }
    } else if (method === 'POST') {
        if (segments.length === 4 && segments[3] === 'read') {
            return await markAsRead(request, segments[2]);
        } else if (segments.length === 3 && segments[2] === 'read-all') {
            return await markAllAsRead(request);
        }
    } else if (method === 'DELETE') {
        if (segments.length === 3) {
            return await deleteNotification(request, segments[2]);
        }
    }

    return errorResponse('Notifications endpoint not found', 404);
}

/**
 * Get user notifications
 */
async function getNotifications(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const unreadOnly = url.searchParams.get('unread') === 'true';
        const offset = (page - 1) * limit;

        const db = getDB();

        let query = `
            SELECT * FROM notifications WHERE user_uuid = ?
        `;

        const params = [userData.uuid];

        if (unreadOnly) {
            query += ` AND is_read = 0`;
        }

        query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const notificationsResult = await db.prepare(query).bind(...params).all();
        const notifications = notificationsResult.results || [];

        // Get total count
        let countQuery = `SELECT COUNT(*) as total FROM notifications WHERE user_uuid = ?`;
        const countParams = [userData.uuid];

        if (unreadOnly) {
            countQuery += ` AND is_read = 0`;
        }

        const countResult = await db.prepare(countQuery).bind(...countParams).first();
        const total = countResult.total || 0;

        return successResponse({
            notifications,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy thông báo');
    }
}

/**
 * Get unread count
 */
async function getUnreadCount(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        const result = await db.prepare(`
            SELECT COUNT(*) as count FROM notifications WHERE user_uuid = ? AND is_read = 0
        `).bind(userData.uuid).first();

        return successResponse({ 
            unread_count: result.count || 0 
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi đếm thông báo');
    }
}

/**
 * Mark notification as read
 */
async function markAsRead(request, notificationUuid) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        // Verify ownership
        const notification = await db.prepare(`
            SELECT user_uuid FROM notifications WHERE uuid = ?
        `).bind(notificationUuid).first();

        if (!notification) {
            return notFoundResponse('Không tìm thấy thông báo');
        }

        if (notification.user_uuid !== userData.uuid) {
            return errorResponse('Bạn không có quyền truy cập thông báo này', 403);
        }

        await db.prepare(`
            UPDATE notifications SET is_read = 1 WHERE uuid = ?
        `).bind(notificationUuid).run();

        return successResponse(null, 'Đã đánh dấu đã đọc');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi cập nhật thông báo');
    }
}

/**
 * Mark all as read
 */
async function markAllAsRead(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        await db.prepare(`
            UPDATE notifications SET is_read = 1 WHERE user_uuid = ? AND is_read = 0
        `).bind(userData.uuid).run();

        return successResponse(null, 'Đã đánh dấu tất cả là đã đọc');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi cập nhật thông báo');
    }
}

/**
 * Delete notification
 */
async function deleteNotification(request, notificationUuid) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        // Verify ownership
        const notification = await db.prepare(`
            SELECT user_uuid FROM notifications WHERE uuid = ?
        `).bind(notificationUuid).first();

        if (!notification) {
            return notFoundResponse('Không tìm thấy thông báo');
        }

        if (notification.user_uuid !== userData.uuid) {
            return errorResponse('Bạn không có quyền xóa thông báo này', 403);
        }

        await db.prepare(`
            DELETE FROM notifications WHERE uuid = ?
        `).bind(notificationUuid).run();

        return successResponse(null, 'Đã xóa thông báo');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi xóa thông báo');
    }
}
