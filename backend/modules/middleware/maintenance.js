// ==============================================
// MAINTENANCE MODE MIDDLEWARE
// ==============================================

import { getDB } from '../utils/globals.js';
import { errorResponse } from '../utils/responses.js';

export async function checkMaintenanceMode() {
    try {
        const db = getDB();
        
        const setting = await db.prepare(`
            SELECT value FROM system_settings WHERE key = 'maintenance_mode'
        `).first();

        if (setting && setting.value === '1') {
            return new Response(JSON.stringify({
                success: false,
                maintenance: true,
                message: 'Hệ thống đang bảo trì. Vui lòng quay lại sau.'
            }), {
                status: 503,
                headers: { 
                    'Content-Type': 'application/json',
                    'Retry-After': '3600'
                }
            });
        }

        return null; // No maintenance mode
    } catch (error) {
        console.error('Maintenance check error:', error);
        return null; // Allow request if check fails
    }
}
