// ==============================================
// ADMIN ROUTES - Admin Panel Operations
// ==============================================

import { getDB } from '../utils/globals.js';
import { verifyJWTFromRequest } from '../utils/jwt.js';
import { 
    successResponse, 
    errorResponse, 
    unauthorizedResponse,
    forbiddenResponse,
    serverErrorResponse 
} from '../utils/responses.js';

export async function handleAdmin(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    // Verify admin
    const userData = await verifyJWTFromRequest(request);
    if (!userData) {
        return unauthorizedResponse();
    }
    
    if (userData.role !== 'admin') {
        return forbiddenResponse('Chỉ admin mới có quyền truy cập');
    }
    
    if (method === 'GET') {
        if (segments.length === 3 && segments[2] === 'stats') {
            return await getStats(request);
        } else if (segments.length === 3 && segments[2] === 'users') {
            return await getAllUsers(request);
        } else if (segments.length === 3 && segments[2] === 'pets') {
            return await getAllPets(request);
        } else if (segments.length === 3 && segments[2] === 'transactions') {
            return await getAllTransactions(request);
        }
    } else if (method === 'POST') {
        if (segments.length === 4 && segments[2] === 'maintenance') {
            return await setMaintenance(request);
        }
    } else if (method === 'PUT' || method === 'PATCH') {
        if (segments.length === 4 && segments[2] === 'users') {
            return await updateUser(request, segments[3]);
        }
    } else if (method === 'DELETE') {
        if (segments.length === 4 && segments[2] === 'pets') {
            return await deletePet(segments[3]);
        } else if (segments.length === 4 && segments[2] === 'users') {
            return await deleteUser(segments[3]);
        }
    }

    return errorResponse('Admin endpoint not found', 404);
}

/**
 * Get system stats
 */
async function getStats(request) {
    try {
        const db = getDB();

        const usersCount = await db.prepare(`
            SELECT COUNT(*) as total FROM users
        `).first();

        const petsCount = await db.prepare(`
            SELECT COUNT(*) as total FROM pets
        `).first();

        const petsAvailable = await db.prepare(`
            SELECT COUNT(*) as total FROM pets WHERE status = 'available'
        `).first();

        const petsSold = await db.prepare(`
            SELECT COUNT(*) as total FROM pets WHERE status = 'sold'
        `).first();

        const transactionsCount = await db.prepare(`
            SELECT COUNT(*) as total FROM transactions
        `).first();

        const transactionsCompleted = await db.prepare(`
            SELECT COUNT(*) as total FROM transactions WHERE status = 'completed'
        `).first();

        const totalRevenue = await db.prepare(`
            SELECT SUM(amount) as total FROM transactions WHERE status = 'completed'
        `).first();

        const ticketsOpen = await db.prepare(`
            SELECT COUNT(*) as total FROM support_tickets WHERE status = 'open'
        `).first();

        return successResponse({
            users: {
                total: usersCount.total || 0
            },
            pets: {
                total: petsCount.total || 0,
                available: petsAvailable.total || 0,
                sold: petsSold.total || 0
            },
            transactions: {
                total: transactionsCount.total || 0,
                completed: transactionsCompleted.total || 0
            },
            revenue: {
                total: totalRevenue.total || 0
            },
            support: {
                open_tickets: ticketsOpen.total || 0
            }
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy thống kê');
    }
}

/**
 * Get all users
 */
async function getAllUsers(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const offset = (page - 1) * limit;
        const search = url.searchParams.get('search');

        const db = getDB();

        let query = `SELECT uuid, name, email, phone, address, avatar_url, role, rating, balance, created_at FROM users WHERE 1=1`;
        const params = [];

        if (search) {
            query += ` AND (name LIKE ? OR email LIKE ?)`;
            const searchPattern = `%${search}%`;
            params.push(searchPattern, searchPattern);
        }

        query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const usersResult = await db.prepare(query).bind(...params).all();
        const users = usersResult.results || [];

        // Get total count
        let countQuery = `SELECT COUNT(*) as total FROM users WHERE 1=1`;
        const countParams = [];

        if (search) {
            countQuery += ` AND (name LIKE ? OR email LIKE ?)`;
            const searchPattern = `%${search}%`;
            countParams.push(searchPattern, searchPattern);
        }

        const countResult = await db.prepare(countQuery).bind(...countParams).first();
        const total = countResult.total || 0;

        return successResponse({
            users,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy danh sách người dùng');
    }
}

/**
 * Get all pets
 */
async function getAllPets(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const offset = (page - 1) * limit;
        const status = url.searchParams.get('status');

        const db = getDB();

        let query = `
            SELECT p.*, u.name as seller_name
            FROM pets p 
            JOIN users u ON p.user_uuid = u.uuid
            WHERE 1=1
        `;
        const params = [];

        if (status) {
            query += ` AND p.status = ?`;
            params.push(status);
        }

        query += ` ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const petsResult = await db.prepare(query).bind(...params).all();
        const pets = petsResult.results || [];

        // Get total count
        let countQuery = `SELECT COUNT(*) as total FROM pets WHERE 1=1`;
        const countParams = [];

        if (status) {
            countQuery += ` AND status = ?`;
            countParams.push(status);
        }

        const countResult = await db.prepare(countQuery).bind(...countParams).first();
        const total = countResult.total || 0;

        return successResponse({
            pets,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy danh sách thú cưng');
    }
}

/**
 * Get all transactions
 */
async function getAllTransactions(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const offset = (page - 1) * limit;

        const db = getDB();

        const transactionsResult = await db.prepare(`
            SELECT t.*, 
                   p.name as pet_name,
                   buyer.name as buyer_name,
                   seller.name as seller_name
            FROM transactions t
            JOIN pets p ON t.pet_uuid = p.uuid
            JOIN users buyer ON t.buyer_uuid = buyer.uuid
            JOIN users seller ON t.seller_uuid = seller.uuid
            ORDER BY t.created_at DESC
            LIMIT ? OFFSET ?
        `).bind(limit, offset).all();

        const transactions = transactionsResult.results || [];

        const countResult = await db.prepare(`
            SELECT COUNT(*) as total FROM transactions
        `).first();

        const total = countResult.total || 0;

        return successResponse({
            transactions,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy lịch sử giao dịch');
    }
}

/**
 * Set maintenance mode
 */
async function setMaintenance(request) {
    try {
        const data = await request.json();
        const { enabled } = data;

        if (enabled === undefined) {
            return errorResponse('Thiếu thông tin enabled', 400);
        }

        const db = getDB();

        await db.prepare(`
            INSERT INTO system_settings (key, value, description, category, created_at, updated_at)
            VALUES ('maintenance_mode', ?, 'System maintenance mode', 'system', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            ON CONFLICT(key) DO UPDATE SET 
                value = excluded.value,
                updated_at = CURRENT_TIMESTAMP
        `).bind(enabled ? '1' : '0').run();

        return successResponse(null, enabled ? 'Đã bật chế độ bảo trì' : 'Đã tắt chế độ bảo trì');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi cập nhật chế độ bảo trì');
    }
}

/**
 * Update user (admin)
 */
async function updateUser(request, userUuid) {
    try {
        const data = await request.json();
        const { role, balance } = data;

        const db = getDB();

        const updates = [];
        const params = [];

        if (role !== undefined) {
            updates.push('role = ?');
            params.push(role);
        }

        if (balance !== undefined) {
            updates.push('balance = ?');
            params.push(balance);
        }

        if (updates.length === 0) {
            return errorResponse('Không có thông tin để cập nhật', 400);
        }

        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(userUuid);

        const updateQuery = `
            UPDATE users 
            SET ${updates.join(', ')}
            WHERE uuid = ?
            RETURNING uuid, name, email, role, balance
        `;

        const user = await db.prepare(updateQuery).bind(...params).first();

        if (!user) {
            return errorResponse('Không thể cập nhật người dùng', 500);
        }

        return successResponse({ user }, 'Cập nhật người dùng thành công');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi cập nhật người dùng');
    }
}

/**
 * Delete pet (admin)
 */
async function deletePet(petUuid) {
    try {
        const db = getDB();

        await db.prepare(`
            DELETE FROM pets WHERE uuid = ?
        `).bind(petUuid).run();

        return successResponse(null, 'Xóa thú cưng thành công');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi xóa thú cưng');
    }
}

/**
 * Delete user (admin)
 */
async function deleteUser(userUuid) {
    try {
        const db = getDB();

        await db.prepare(`
            DELETE FROM users WHERE uuid = ?
        `).bind(userUuid).run();

        return successResponse(null, 'Xóa người dùng thành công');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi xóa người dùng');
    }
}
