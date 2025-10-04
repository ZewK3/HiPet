// ==============================================
// SYSTEM ROUTES - Health Check & Status
// ==============================================

import { getDB } from '../utils/globals.js';
import { successResponse, serverErrorResponse } from '../utils/responses.js';

export async function handleSystem(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 3 && segments[2] === 'health') {
            return await healthCheck(request);
        } else if (segments.length === 3 && segments[2] === 'status') {
            return await getSystemStatus(request);
        }
    }

    return successResponse({
        message: 'HiPet API v3.0',
        timestamp: new Date().toISOString()
    });
}

/**
 * Health check endpoint
 */
async function healthCheck(request) {
    try {
        const db = getDB();
        
        // Test database connection
        const result = await db.prepare(`SELECT 1 as test`).first();
        
        if (result.test !== 1) {
            throw new Error('Database check failed');
        }

        return successResponse({
            status: 'healthy',
            timestamp: new Date().toISOString(),
            database: 'connected',
            version: '3.0.0'
        });

    } catch (error) {
        return serverErrorResponse(error, 'System unhealthy');
    }
}

/**
 * Get system status
 */
async function getSystemStatus(request) {
    try {
        const db = getDB();

        // Check maintenance mode (default to false if not set)
        const settings = await db.prepare(`
            SELECT value FROM system_settings WHERE key = 'maintenance_mode'
        `).first();

        const maintenanceMode = settings?.value === '1' || false;

        // Get basic stats
        const usersCount = await db.prepare(`
            SELECT COUNT(*) as total FROM users
        `).first();

        const petsCount = await db.prepare(`
            SELECT COUNT(*) as total FROM pets
        `).first();

        return successResponse({
            maintenance_mode: maintenanceMode,
            timestamp: new Date().toISOString(),
            version: '3.0.0',
            stats: {
                users: usersCount.total || 0,
                pets: petsCount.total || 0
            }
        });

    } catch (error) {
        return serverErrorResponse(error, 'Không thể lấy trạng thái hệ thống');
    }
}
