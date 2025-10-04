// ==============================================
// FAVORITES ROUTES
// ==============================================

import { getDB } from '../utils/globals.js';
import { verifyJWTFromRequest } from '../utils/jwt.js';
import { 
    successResponse, 
    errorResponse, 
    unauthorizedResponse,
    serverErrorResponse 
} from '../utils/responses.js';

export async function handleFavorites(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 2) {
            return await getFavorites(request);
        }
    }

    return errorResponse('Favorites endpoint not found', 404);
}

/**
 * Get user's favorite pets
 */
async function getFavorites(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const offset = (page - 1) * limit;

        const db = getDB();

        const favoritesResult = await db.prepare(`
            SELECT f.uuid as favorite_uuid, f.created_at as favorited_at,
                   p.*, 
                   u.name as seller_name, u.rating as seller_rating,
                   (SELECT url FROM pet_images WHERE pet_uuid = p.uuid AND is_primary = 1 LIMIT 1) as primary_image
            FROM favorites f
            JOIN pets p ON f.pet_uuid = p.uuid
            JOIN users u ON p.user_uuid = u.uuid
            WHERE f.user_uuid = ?
            ORDER BY f.created_at DESC
            LIMIT ? OFFSET ?
        `).bind(userData.uuid, limit, offset).all();

        const favorites = favoritesResult.results || [];

        // Get total count
        const countResult = await db.prepare(`
            SELECT COUNT(*) as total FROM favorites WHERE user_uuid = ?
        `).bind(userData.uuid).first();

        const total = countResult.total || 0;

        return successResponse({
            favorites,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy danh sách yêu thích');
    }
}
