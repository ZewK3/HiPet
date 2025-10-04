// ==============================================
// REVIEWS ROUTES - Ratings & Reviews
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

export async function handleReviews(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 2) {
            return await getReviews(request);
        }
    } else if (method === 'POST') {
        if (segments.length === 2) {
            return await createReview(request);
        }
    }

    return errorResponse('Reviews endpoint not found', 404);
}

/**
 * Get reviews for a pet or seller
 */
async function getReviews(request) {
    try {
        const url = new URL(request.url);
        const petUuid = url.searchParams.get('pet_uuid');
        const sellerUuid = url.searchParams.get('seller_uuid');
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const offset = (page - 1) * limit;

        if (!petUuid && !sellerUuid) {
            return errorResponse('Thiếu thông tin pet_uuid hoặc seller_uuid', 400);
        }

        const db = getDB();

        let query = `
            SELECT r.*, 
                   u.name as reviewer_name, u.avatar_url as reviewer_avatar,
                   p.name as pet_name
            FROM reviews r
            JOIN users u ON r.reviewer_uuid = u.uuid
            LEFT JOIN pets p ON r.pet_uuid = p.uuid
            WHERE 1=1
        `;

        const params = [];

        if (petUuid) {
            query += ` AND r.pet_uuid = ?`;
            params.push(petUuid);
        }

        if (sellerUuid) {
            query += ` AND r.seller_uuid = ?`;
            params.push(sellerUuid);
        }

        query += ` ORDER BY r.created_at DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const reviewsResult = await db.prepare(query).bind(...params).all();
        const reviews = reviewsResult.results || [];

        // Get total and average rating
        let countQuery = `SELECT COUNT(*) as total, AVG(rating) as avg_rating FROM reviews WHERE 1=1`;
        const countParams = [];

        if (petUuid) {
            countQuery += ` AND pet_uuid = ?`;
            countParams.push(petUuid);
        }

        if (sellerUuid) {
            countQuery += ` AND seller_uuid = ?`;
            countParams.push(sellerUuid);
        }

        const statsResult = await db.prepare(countQuery).bind(...countParams).first();

        return successResponse({
            reviews,
            stats: {
                total: statsResult.total || 0,
                average_rating: statsResult.avg_rating ? parseFloat(statsResult.avg_rating.toFixed(1)) : 0
            },
            pagination: {
                page,
                limit,
                total: statsResult.total || 0,
                totalPages: Math.ceil((statsResult.total || 0) / limit)
            }
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy đánh giá');
    }
}

/**
 * Create review
 */
async function createReview(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const data = await request.json();
        const { pet_uuid, seller_uuid, rating, comment } = data;

        if (!seller_uuid) {
            return errorResponse('Thiếu thông tin người bán', 400);
        }

        if (!rating || rating < 1 || rating > 5) {
            return errorResponse('Đánh giá phải từ 1 đến 5 sao', 400);
        }

        const db = getDB();

        // Check if user already reviewed
        const existing = await db.prepare(`
            SELECT uuid FROM reviews 
            WHERE reviewer_uuid = ? AND seller_uuid = ? AND pet_uuid IS ?
        `).bind(userData.uuid, seller_uuid, pet_uuid || null).first();

        if (existing) {
            return errorResponse('Bạn đã đánh giá rồi', 400);
        }

        // Create review
        const review = await db.prepare(`
            INSERT INTO reviews (reviewer_uuid, seller_uuid, pet_uuid, rating, comment)
            VALUES (?, ?, ?, ?, ?)
            RETURNING uuid, reviewer_uuid, seller_uuid, pet_uuid, rating, comment, created_at
        `).bind(userData.uuid, seller_uuid, pet_uuid || null, rating, comment || null).first();

        // Update seller rating
        const avgResult = await db.prepare(`
            SELECT AVG(rating) as avg_rating FROM reviews WHERE seller_uuid = ?
        `).bind(seller_uuid).first();

        await db.prepare(`
            UPDATE users SET rating = ? WHERE uuid = ?
        `).bind(avgResult.avg_rating, seller_uuid).run();

        return successResponse({ 
            review 
        }, 'Đánh giá thành công', 201);

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi tạo đánh giá');
    }
}
