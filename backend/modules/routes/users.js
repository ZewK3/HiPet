// ==============================================
// USERS ROUTES - Profile & Management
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

export async function handleUsers(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 3) {
            const identifier = segments[2];
            if (identifier === 'top-sellers') {
                return await getTopSellers(request);
            } else {
                return await getUserProfile(identifier);
            }
        } else if (segments.length === 4 && segments[3] === 'pets') {
            return await getUserPets(segments[2], request);
        }
    } else if (method === 'PUT' || method === 'PATCH') {
        if (segments.length === 3) {
            return await updateUserProfile(request, segments[2]);
        }
    }

    return errorResponse('Users endpoint not found', 404);
}

/**
 * Get user profile by UUID
 */
async function getUserProfile(userUuid) {
    try {
        const db = getDB();

        const user = await db.prepare(`
            SELECT 
                uuid, name, email, phone, location, bio, avatar_url, 
                role, rating, balance, 
                total_pet_views, total_pet_favorites,
                created_at, updated_at
            FROM users 
            WHERE uuid = ?
        `).bind(userUuid).first();

        if (!user) {
            return notFoundResponse('Không tìm thấy người dùng');
        }

        // Get user stats
        const petsCount = await db.prepare(`
            SELECT COUNT(*) as total FROM pets WHERE user_uuid = ? AND status = 'available'
        `).bind(userUuid).first();

        const soldCount = await db.prepare(`
            SELECT COUNT(*) as total FROM pets WHERE user_uuid = ? AND status = 'sold'
        `).bind(userUuid).first();

        user.stats = {
            active_pets: petsCount?.total || 0,
            sold_pets: soldCount?.total || 0
        };

        return successResponse({ user });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy thông tin người dùng');
    }
}

/**
 * Get user's pets
 */
async function getUserPets(userUuid, request) {
    try {
        const url = new URL(request.url);
        const status = url.searchParams.get('status') || 'available';

        const db = getDB();

        const petsResult = await db.prepare(`
            SELECT p.*, 
                   (SELECT url FROM pet_images WHERE pet_uuid = p.uuid AND is_primary = 1 LIMIT 1) as primary_image
            FROM pets p
            WHERE p.user_uuid = ? AND p.status = ?
            ORDER BY p.created_at DESC
        `).bind(userUuid, status).all();

        return successResponse({
            pets: petsResult.results || []
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy danh sách thú cưng');
    }
}

/**
 * Update user profile
 */
async function updateUserProfile(request, userUuid) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        // Only allow users to update their own profile (or admin)
        if (userData.uuid !== userUuid && userData.role !== 'admin') {
            return forbiddenResponse('Bạn không có quyền chỉnh sửa hồ sơ này');
        }

        const data = await request.json();
        const { name, phone, location, bio, avatar_url } = data;

        const db = getDB();

        // Build update query dynamically
        const updates = [];
        const params = [];

        if (name !== undefined) {
            updates.push('name = ?');
            params.push(name);
        }
        if (phone !== undefined) {
            updates.push('phone = ?');
            params.push(phone);
        }
        if (location !== undefined) {
            updates.push('location = ?');
            params.push(location);
        }
        if (bio !== undefined) {
            updates.push('bio = ?');
            params.push(bio);
        }
        if (avatar_url !== undefined) {
            updates.push('avatar_url = ?');
            params.push(avatar_url);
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
            RETURNING uuid, name, email, phone, address, avatar_url, role, rating, balance, updated_at
        `;

        const updatedUser = await db.prepare(updateQuery).bind(...params).first();

        if (!updatedUser) {
            return errorResponse('Không thể cập nhật hồ sơ', 500);
        }

        return successResponse({ 
            user: updatedUser 
        }, 'Cập nhật hồ sơ thành công');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi cập nhật hồ sơ');
    }
}

/**
 * Get top sellers
 */
async function getTopSellers(request) {
    try {
        const url = new URL(request.url);
        const limit = parseInt(url.searchParams.get('limit') || '10');

        const db = getDB();

        const sellersResult = await db.prepare(`
            SELECT u.uuid, u.name, u.avatar_url, u.rating,
                   COUNT(DISTINCT p.uuid) as total_pets,
                   COUNT(DISTINCT CASE WHEN p.status = 'sold' THEN p.uuid END) as sold_count
            FROM users u
            LEFT JOIN pets p ON u.uuid = p.user_uuid
            WHERE u.role = 'user'
            GROUP BY u.uuid
            HAVING sold_count > 0
            ORDER BY sold_count DESC, u.rating DESC
            LIMIT ?
        `).bind(limit).all();

        return successResponse({
            sellers: sellersResult.results || []
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy top người bán');
    }
}
