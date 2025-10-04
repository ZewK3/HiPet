// ==============================================
// SUPPORT ROUTES - Support Tickets
// ==============================================

import { getDB } from '../utils/globals.js';
import { verifyJWTFromRequest } from '../utils/jwt.js';
import { 
    successResponse, 
    errorResponse, 
    unauthorizedResponse,
    forbiddenResponse,
    notFoundResponse,
    serverErrorResponse 
} from '../utils/responses.js';

export async function handleSupport(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 2) {
            return await getTickets(request);
        } else if (segments.length === 3) {
            return await getTicket(request, segments[2]);
        }
    } else if (method === 'POST') {
        if (segments.length === 2) {
            return await createTicket(request);
        } else if (segments.length === 4 && segments[3] === 'close') {
            return await closeTicket(request, segments[2]);
        }
    } else if (method === 'PUT' || method === 'PATCH') {
        if (segments.length === 3) {
            return await updateTicket(request, segments[2]);
        }
    }

    return errorResponse('Support endpoint not found', 404);
}

/**
 * Get support tickets
 */
async function getTickets(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const status = url.searchParams.get('status');
        const offset = (page - 1) * limit;

        const db = getDB();

        let query = `
            SELECT st.*, u.name as user_name, u.email as user_email
            FROM support_tickets st
            JOIN users u ON st.user_uuid = u.uuid
            WHERE 1=1
        `;

        const params = [];

        // Non-admin users can only see their own tickets
        if (userData.role !== 'admin') {
            query += ` AND st.user_uuid = ?`;
            params.push(userData.uuid);
        }

        if (status) {
            query += ` AND st.status = ?`;
            params.push(status);
        }

        query += ` ORDER BY st.created_at DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const ticketsResult = await db.prepare(query).bind(...params).all();
        const tickets = ticketsResult.results || [];

        // Get total count
        let countQuery = `SELECT COUNT(*) as total FROM support_tickets WHERE 1=1`;
        const countParams = [];

        if (userData.role !== 'admin') {
            countQuery += ` AND user_uuid = ?`;
            countParams.push(userData.uuid);
        }

        if (status) {
            countQuery += ` AND status = ?`;
            countParams.push(status);
        }

        const countResult = await db.prepare(countQuery).bind(...countParams).first();
        const total = countResult.total || 0;

        return successResponse({
            tickets,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy danh sách ticket');
    }
}

/**
 * Get single ticket
 */
async function getTicket(request, ticketUuid) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        const ticket = await db.prepare(`
            SELECT st.*, u.name as user_name, u.email as user_email, u.phone as user_phone
            FROM support_tickets st
            JOIN users u ON st.user_uuid = u.uuid
            WHERE st.uuid = ?
        `).bind(ticketUuid).first();

        if (!ticket) {
            return notFoundResponse('Không tìm thấy ticket');
        }

        // Non-admin users can only see their own tickets
        if (userData.role !== 'admin' && ticket.user_uuid !== userData.uuid) {
            return forbiddenResponse('Bạn không có quyền xem ticket này');
        }

        return successResponse({ ticket });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy thông tin ticket');
    }
}

/**
 * Create support ticket
 */
async function createTicket(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const data = await request.json();
        const { subject, message, category = 'general' } = data;

        if (!subject || !message) {
            return errorResponse('Thiếu tiêu đề hoặc nội dung', 400);
        }

        const db = getDB();

        const ticket = await db.prepare(`
            INSERT INTO support_tickets (user_uuid, subject, message, category, status)
            VALUES (?, ?, ?, ?, 'open')
            RETURNING uuid, user_uuid, subject, message, category, status, created_at
        `).bind(userData.uuid, subject, message, category).first();

        return successResponse({ 
            ticket 
        }, 'Tạo ticket thành công', 201);

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi tạo ticket');
    }
}

/**
 * Update ticket (admin only - add response)
 */
async function updateTicket(request, ticketUuid) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        if (userData.role !== 'admin') {
            return forbiddenResponse('Chỉ admin mới có thể cập nhật ticket');
        }

        const data = await request.json();
        const { response, status } = data;

        const db = getDB();

        const updates = [];
        const params = [];

        if (response !== undefined) {
            updates.push('response = ?');
            params.push(response);
        }

        if (status !== undefined) {
            updates.push('status = ?');
            params.push(status);
        }

        if (updates.length === 0) {
            return errorResponse('Không có thông tin để cập nhật', 400);
        }

        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(ticketUuid);

        const updateQuery = `
            UPDATE support_tickets 
            SET ${updates.join(', ')}
            WHERE uuid = ?
            RETURNING uuid, user_uuid, subject, message, response, category, status, updated_at
        `;

        const ticket = await db.prepare(updateQuery).bind(...params).first();

        if (!ticket) {
            return notFoundResponse('Không tìm thấy ticket');
        }

        return successResponse({ 
            ticket 
        }, 'Cập nhật ticket thành công');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi cập nhật ticket');
    }
}

/**
 * Close ticket
 */
async function closeTicket(request, ticketUuid) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        // Get ticket
        const ticket = await db.prepare(`
            SELECT user_uuid FROM support_tickets WHERE uuid = ?
        `).bind(ticketUuid).first();

        if (!ticket) {
            return notFoundResponse('Không tìm thấy ticket');
        }

        // Only ticket owner or admin can close
        if (userData.role !== 'admin' && ticket.user_uuid !== userData.uuid) {
            return forbiddenResponse('Bạn không có quyền đóng ticket này');
        }

        await db.prepare(`
            UPDATE support_tickets 
            SET status = 'closed', updated_at = CURRENT_TIMESTAMP
            WHERE uuid = ?
        `).bind(ticketUuid).run();

        return successResponse(null, 'Đã đóng ticket');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi đóng ticket');
    }
}
