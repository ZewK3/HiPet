// ==============================================
// UPLOAD ROUTES - File Uploads (R2 Storage)
// ==============================================

import { getBucket } from '../utils/globals.js';
import { verifyJWTFromRequest } from '../utils/jwt.js';
import { getDB } from '../utils/globals.js';
import { 
    successResponse, 
    errorResponse, 
    unauthorizedResponse,
    notFoundResponse,
    serverErrorResponse 
} from '../utils/responses.js';

export async function handleUpload(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'POST') {
        if (segments.length === 3 && segments[2] === 'avatar') {
            return await uploadAvatar(request);
        } else if (segments.length === 3 && segments[2] === 'pet-image') {
            return await uploadPetImage(request);
        }
    } else if (method === 'DELETE') {
        if (segments.length === 4 && segments[2] === 'pet-image') {
            return await deletePetImage(request, segments[3]);
        }
    }

    return errorResponse('Upload endpoint not found', 404);
}

/**
 * Upload avatar
 */
async function uploadAvatar(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const contentType = request.headers.get('content-type');
        
        if (!contentType || !contentType.startsWith('multipart/form-data')) {
            return errorResponse('Content-Type phải là multipart/form-data', 400);
        }

        const formData = await request.formData();
        const file = formData.get('file');

        if (!file) {
            return errorResponse('Không tìm thấy file', 400);
        }

        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            return errorResponse('Chỉ chấp nhận file ảnh (JPEG, PNG, WebP)', 400);
        }

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            return errorResponse('Kích thước file tối đa 5MB', 400);
        }

        const bucket = getBucket();
        const fileExtension = file.name.split('.').pop();
        const storageKey = `avatars/${userData.uuid}_${Date.now()}.${fileExtension}`;

        // Upload to R2
        await bucket.put(storageKey, file.stream(), {
            httpMetadata: {
                contentType: file.type
            }
        });

        const publicUrl = `https://storage.zewk.fun/${storageKey}`;

        // Update user avatar_url
        const db = getDB();
        await db.prepare(`
            UPDATE users SET avatar_url = ? WHERE uuid = ?
        `).bind(publicUrl, userData.uuid).run();

        return successResponse({
            url: publicUrl
        }, 'Upload avatar thành công', 201);

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi upload avatar');
    }
}

/**
 * Upload pet image
 */
async function uploadPetImage(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const contentType = request.headers.get('content-type');
        
        if (!contentType || !contentType.startsWith('multipart/form-data')) {
            return errorResponse('Content-Type phải là multipart/form-data', 400);
        }

        const formData = await request.formData();
        const file = formData.get('file');
        const petUuid = formData.get('pet_uuid');
        const isPrimary = formData.get('is_primary') === 'true';
        const altText = formData.get('alt_text');

        if (!file) {
            return errorResponse('Không tìm thấy file', 400);
        }

        if (!petUuid) {
            return errorResponse('Thiếu thông tin pet_uuid', 400);
        }

        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            return errorResponse('Chỉ chấp nhận file ảnh (JPEG, PNG, WebP)', 400);
        }

        // Validate file size (max 10MB)
        if (file.size > 10 * 1024 * 1024) {
            return errorResponse('Kích thước file tối đa 10MB', 400);
        }

        const db = getDB();

        // Verify pet ownership
        const pet = await db.prepare(`
            SELECT user_uuid FROM pets WHERE uuid = ?
        `).bind(petUuid).first();

        if (!pet) {
            return notFoundResponse('Không tìm thấy thú cưng');
        }

        if (pet.user_uuid !== userData.uuid && userData.role !== 'admin') {
            return errorResponse('Bạn không có quyền upload ảnh cho thú cưng này', 403);
        }

        const bucket = getBucket();
        const fileExtension = file.name.split('.').pop();
        const storageKey = `pets/${petUuid}/${Date.now()}.${fileExtension}`;

        // Upload to R2
        await bucket.put(storageKey, file.stream(), {
            httpMetadata: {
                contentType: file.type
            }
        });

        const publicUrl = `https://storage.zewk.fun/${storageKey}`;

        // If this is primary image, unset other primary images
        if (isPrimary) {
            await db.prepare(`
                UPDATE pet_images SET is_primary = 0 WHERE pet_uuid = ?
            `).bind(petUuid).run();
        }

        // Save to database
        const imageRecord = await db.prepare(`
            INSERT INTO pet_images (pet_uuid, url, storage_key, alt_text, is_primary, file_size, mime_type)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            RETURNING uuid, pet_uuid, url, alt_text, is_primary, created_at
        `).bind(
            petUuid,
            publicUrl,
            storageKey,
            altText || null,
            isPrimary ? 1 : 0,
            file.size,
            file.type
        ).first();

        return successResponse({
            image: imageRecord
        }, 'Upload ảnh thành công', 201);

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi upload ảnh');
    }
}

/**
 * Delete pet image
 */
async function deletePetImage(request, imageUuid) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        // Get image info
        const image = await db.prepare(`
            SELECT pi.*, p.user_uuid
            FROM pet_images pi
            JOIN pets p ON pi.pet_uuid = p.uuid
            WHERE pi.uuid = ?
        `).bind(imageUuid).first();

        if (!image) {
            return notFoundResponse('Không tìm thấy ảnh');
        }

        // Verify ownership
        if (image.user_uuid !== userData.uuid && userData.role !== 'admin') {
            return errorResponse('Bạn không có quyền xóa ảnh này', 403);
        }

        // Delete from R2
        const bucket = getBucket();
        await bucket.delete(image.storage_key);

        // Delete from database
        await db.prepare(`
            DELETE FROM pet_images WHERE uuid = ?
        `).bind(imageUuid).run();

        return successResponse(null, 'Xóa ảnh thành công');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi xóa ảnh');
    }
}
