// ==============================================
// PETS ROUTES - CRUD Operations (Part 1/2)
// ==============================================

import { getDB, getBucket } from '../utils/globals.js';
import { verifyJWTFromRequest } from '../utils/jwt.js';
import { 
    successResponse, 
    errorResponse, 
    unauthorizedResponse, 
    forbiddenResponse,
    notFoundResponse,
    serverErrorResponse 
} from '../utils/responses.js';

/**
 * Get pets list with filters and pagination
 */
export async function getPets(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const species = url.searchParams.get('species');
        const minPrice = url.searchParams.get('minPrice');
        const maxPrice = url.searchParams.get('maxPrice');
        const location = url.searchParams.get('location');
        const status = url.searchParams.get('status') || 'available';
        const search = url.searchParams.get('search');
        const userUuid = url.searchParams.get('user_uuid');

        const offset = (page - 1) * limit;
        const db = getDB();

        // Build query
        let query = `
            SELECT p.*, u.name as seller_name, u.rating as seller_rating
            FROM pets p 
            JOIN users u ON p.user_uuid = u.uuid 
            WHERE 1=1
        `;
        
        const params = [];
        
        // Status filter
        if (status) {
            query += ` AND p.status = ?`;
            params.push(status);
        }
        
        // User filter
        if (userUuid) {
            query += ` AND p.user_uuid = ?`;
            params.push(userUuid);
        }
        
        // Species filter
        if (species) {
            query += ` AND p.species = ?`;
            params.push(species);
        }
        
        // Price range
        if (minPrice) {
            query += ` AND p.price >= ?`;
            params.push(parseInt(minPrice));
        }
        
        if (maxPrice) {
            query += ` AND p.price <= ?`;
            params.push(parseInt(maxPrice));
        }
        
        // Location filter
        if (location) {
            query += ` AND p.location LIKE ?`;
            params.push(`%${location}%`);
        }
        
        // Search
        if (search) {
            query += ` AND (p.name LIKE ? OR p.breed LIKE ? OR p.description LIKE ?)`;
            const searchPattern = `%${search}%`;
            params.push(searchPattern, searchPattern, searchPattern);
        }
        
        query += ` ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const petsResult = await db.prepare(query).bind(...params).all();
        const pets = petsResult.results || [];

        // Get images for each pet
        for (const pet of pets) {
            const imagesResult = await db.prepare(`
                SELECT uuid, url, alt_text, is_primary, file_size, mime_type
                FROM pet_images 
                WHERE pet_uuid = ? 
                ORDER BY is_primary DESC, created_at ASC
            `).bind(pet.uuid).all();
            
            pet.images = imagesResult.results || [];
        }

        // Get total count
        let countQuery = `SELECT COUNT(*) as total FROM pets p WHERE 1=1`;
        const countParams = [];
        
        if (status) {
            countQuery += ` AND p.status = ?`;
            countParams.push(status);
        }
        if (userUuid) {
            countQuery += ` AND p.user_uuid = ?`;
            countParams.push(userUuid);
        }
        if (species) {
            countQuery += ` AND p.species = ?`;
            countParams.push(species);
        }
        if (minPrice) {
            countQuery += ` AND p.price >= ?`;
            countParams.push(parseInt(minPrice));
        }
        if (maxPrice) {
            countQuery += ` AND p.price <= ?`;
            countParams.push(parseInt(maxPrice));
        }
        if (location) {
            countQuery += ` AND p.location LIKE ?`;
            countParams.push(`%${location}%`);
        }
        if (search) {
            countQuery += ` AND (p.name LIKE ? OR p.breed LIKE ? OR p.description LIKE ?)`;
            const searchPattern = `%${search}%`;
            countParams.push(searchPattern, searchPattern, searchPattern);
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
 * Get pet by UUID
 */
export async function getPetByUuid(request, petUuid) {
    try {
        const db = getDB();

        const pet = await db.prepare(`
            SELECT p.*, u.name as seller_name, u.rating as seller_rating, u.phone as seller_phone
            FROM pets p 
            JOIN users u ON p.user_uuid = u.uuid 
            WHERE p.uuid = ?
        `).bind(petUuid).first();

        if (!pet) {
            return notFoundResponse('Không tìm thấy thú cưng');
        }

        // Get images
        const imagesResult = await db.prepare(`
            SELECT uuid, url, alt_text, is_primary, file_size, mime_type
            FROM pet_images 
            WHERE pet_uuid = ? 
            ORDER BY is_primary DESC, created_at ASC
        `).bind(petUuid).all();

        pet.images = imagesResult.results || [];

        return successResponse({ pet });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy thông tin thú cưng');
    }
}

/**
 * Get featured pets
 */
export async function getFeaturedPets(request) {
    try {
        const url = new URL(request.url);
        const limit = parseInt(url.searchParams.get('limit') || '6');
        const db = getDB();

        const petsResult = await db.prepare(`
            SELECT p.*, u.name as seller_name, u.rating as seller_rating
            FROM pets p 
            JOIN users u ON p.user_uuid = u.uuid 
            WHERE p.status = 'available'
            ORDER BY p.view_count DESC, p.favorite_count DESC
            LIMIT ?
        `).bind(limit).all();

        const pets = petsResult.results || [];

        // Get images
        for (const pet of pets) {
            const imagesResult = await db.prepare(`
                SELECT uuid, url, is_primary
                FROM pet_images 
                WHERE pet_uuid = ? AND is_primary = 1
                LIMIT 1
            `).bind(pet.uuid).all();
            
            pet.images = imagesResult.results || [];
        }

        return successResponse({ pets });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy thú cưng nổi bật');
    }
}

/**
 * Get recent pets
 */
export async function getRecentPets(request) {
    try {
        const url = new URL(request.url);
        const limit = parseInt(url.searchParams.get('limit') || '6');
        const db = getDB();

        const petsResult = await db.prepare(`
            SELECT p.*, u.name as seller_name, u.rating as seller_rating
            FROM pets p 
            JOIN users u ON p.user_uuid = u.uuid 
            WHERE p.status = 'available'
            ORDER BY p.created_at DESC
            LIMIT ?
        `).bind(limit).all();

        const pets = petsResult.results || [];

        // Get images
        for (const pet of pets) {
            const imagesResult = await db.prepare(`
                SELECT uuid, url, is_primary
                FROM pet_images 
                WHERE pet_uuid = ? AND is_primary = 1
                LIMIT 1
            `).bind(pet.uuid).all();
            
            pet.images = imagesResult.results || [];
        }

        return successResponse({ pets });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy thú cưng mới nhất');
    }
}

/**
 * Get pet images
 */
export async function getPetImages(petUuid) {
    try {
        const db = getDB();

        const imagesResult = await db.prepare(`
            SELECT uuid, url, alt_text, is_primary, file_size, mime_type, storage_key
            FROM pet_images 
            WHERE pet_uuid = ? 
            ORDER BY is_primary DESC, created_at ASC
        `).bind(petUuid).all();

        return successResponse({
            images: imagesResult.results || []
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy hình ảnh');
    }
}
