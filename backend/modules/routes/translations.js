/**
 * Translation Routes - /api/translations
 * Serve translations for UI multilingual support
 */

import { successResponse, errorResponse } from '../utils/responses.js';

/**
 * GET /api/translations/:language
 * Get all translations for a specific language
 */
export async function getTranslations(request, env) {
    try {
        const url = new URL(request.url);
        const language = url.pathname.split('/').pop(); // 'vi' or 'en'
        
        // Validate language
        if (!['vi', 'en'].includes(language)) {
            return errorResponse('Invalid language. Supported: vi, en', 400);
        }
        
        // Query translations from D1
        const result = await env.DB.prepare(`
            SELECT key, value, category
            FROM translations
            WHERE language = ?
            ORDER BY category, key
        `).bind(language).all();
        
        return successResponse('Translations loaded', {
            language,
            count: result.results.length,
            translations: result.results
        });
        
    } catch (error) {
        console.error('Error loading translations:', error);
        return errorResponse('Failed to load translations', 500);
    }
}

/**
 * GET /api/translations/:language/category/:category
 * Get translations by category (e.g., 'species', 'ui', 'breed')
 */
export async function getTranslationsByCategory(request, env) {
    try {
        const url = new URL(request.url);
        const parts = url.pathname.split('/');
        const language = parts[3]; // /api/translations/:language/category/:category
        const category = parts[5];
        
        // Validate
        if (!['vi', 'en'].includes(language)) {
            return errorResponse('Invalid language', 400);
        }
        
        if (!category) {
            return errorResponse('Category required', 400);
        }
        
        // Query
        const result = await env.DB.prepare(`
            SELECT key, value
            FROM translations
            WHERE language = ? AND category = ?
            ORDER BY key
        `).bind(language, category).all();
        
        return successResponse('Translations loaded', {
            language,
            category,
            count: result.results.length,
            translations: result.results
        });
        
    } catch (error) {
        console.error('Error loading translations by category:', error);
        return errorResponse('Failed to load translations', 500);
    }
}

/**
 * POST /api/admin/translations (Admin only)
 * Add or update a translation
 */
export async function upsertTranslation(request, env, userData) {
    try {
        // Admin only
        if (userData.role !== 'admin') {
            return errorResponse('Admin access required', 403);
        }
        
        const { key, language, value, category } = await request.json();
        
        // Validate
        if (!key || !language || !value) {
            return errorResponse('Missing required fields: key, language, value', 400);
        }
        
        if (!['vi', 'en'].includes(language)) {
            return errorResponse('Invalid language', 400);
        }
        
        // Insert or replace
        await env.DB.prepare(`
            INSERT INTO translations (key, language, value, category)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(key, language) 
            DO UPDATE SET value = excluded.value, 
                          category = excluded.category,
                          updated_at = CURRENT_TIMESTAMP
        `).bind(key, language, value, category || 'ui').run();
        
        return successResponse('Translation saved', { key, language, value });
        
    } catch (error) {
        console.error('Error saving translation:', error);
        return errorResponse('Failed to save translation', 500);
    }
}

/**
 * DELETE /api/admin/translations (Admin only)
 * Delete a translation
 */
export async function deleteTranslation(request, env, userData) {
    try {
        // Admin only
        if (userData.role !== 'admin') {
            return errorResponse('Admin access required', 403);
        }
        
        const { key, language } = await request.json();
        
        if (!key || !language) {
            return errorResponse('Missing required fields: key, language', 400);
        }
        
        const result = await env.DB.prepare(`
            DELETE FROM translations
            WHERE key = ? AND language = ?
        `).bind(key, language).run();
        
        if (result.changes === 0) {
            return errorResponse('Translation not found', 404);
        }
        
        return successResponse('Translation deleted', { key, language });
        
    } catch (error) {
        console.error('Error deleting translation:', error);
        return errorResponse('Failed to delete translation', 500);
    }
}

/**
 * GET /api/translations/categories
 * Get list of all translation categories
 */
export async function getTranslationCategories(request, env) {
    try {
        const result = await env.DB.prepare(`
            SELECT DISTINCT category, COUNT(*) as count
            FROM translations
            GROUP BY category
            ORDER BY category
        `).all();
        
        return successResponse('Categories loaded', {
            categories: result.results
        });
        
    } catch (error) {
        console.error('Error loading categories:', error);
        return errorResponse('Failed to load categories', 500);
    }
}
