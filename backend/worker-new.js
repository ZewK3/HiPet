// ==============================================
// WORKER ENTRY POINT - Main Handler
// ==============================================

import { setupGlobals } from './modules/utils/globals.js';
import { corsHeaders } from './modules/utils/cors.js';
import { checkMaintenanceMode } from './modules/middleware/maintenance.js';
import { handleAuth } from './modules/routes/auth.js';
import { handlePets } from './modules/routes/pets.js';
import { handleUsers } from './modules/routes/users.js';
import { handleChat } from './modules/routes/chat.js';
import { handleWallet } from './modules/routes/wallet.js';
import { handleTransactions } from './modules/routes/transactions.js';
import { handleFavorites } from './modules/routes/favorites.js';
import { handleReviews } from './modules/routes/reviews.js';
import { handleNotifications } from './modules/routes/notifications.js';
import { handleSupport } from './modules/routes/support.js';
import { handleAdmin } from './modules/routes/admin.js';
import { handleUpload } from './modules/routes/upload.js';
import { handleSystem } from './modules/routes/system.js';

export default {
    async fetch(request, env, ctx) {
        return handleRequest(request, env, ctx);
    }
};

async function handleRequest(request, env, ctx) {
    // Setup global environment variables
    setupGlobals(env);
    
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // Handle CORS preflight
    if (method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        let response;

        // Check maintenance mode (except system/health endpoints)
        if (path.startsWith('/api') && 
            path !== '/api/system/status' && 
            path !== '/api/health') {
            const maintenanceResponse = await checkMaintenanceMode();
            if (maintenanceResponse) return maintenanceResponse;
        }

        // Route handling
        if (path.startsWith('/api/auth')) {
            response = await handleAuth(request, path, method);
        } else if (path.startsWith('/api/pets')) {
            response = await handlePets(request, path, method);
        } else if (path.startsWith('/api/users')) {
            response = await handleUsers(request, path, method);
        } else if (path.startsWith('/api/chat')) {
            response = await handleChat(request, path, method);
        } else if (path.startsWith('/api/wallet')) {
            response = await handleWallet(request, path, method);
        } else if (path.startsWith('/api/transactions')) {
            response = await handleTransactions(request, path, method);
        } else if (path.startsWith('/api/favorites')) {
            response = await handleFavorites(request, path, method);
        } else if (path.startsWith('/api/reviews')) {
            response = await handleReviews(request, path, method);
        } else if (path.startsWith('/api/notifications')) {
            response = await handleNotifications(request, path, method);
        } else if (path.startsWith('/api/support')) {
            response = await handleSupport(request, path, method);
        } else if (path.startsWith('/api/admin')) {
            response = await handleAdmin(request, path, method);
        } else if (path.startsWith('/api/upload')) {
            response = await handleUpload(request, path, method);
        } else if (path.startsWith('/api/system') || path === '/api/health') {
            response = await handleSystem(request, path, method);
        } else {
            response = new Response(JSON.stringify({ 
                message: 'Endpoint not found',
                path: path 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Add CORS headers
        Object.entries(corsHeaders).forEach(([key, value]) => {
            response.headers.set(key, value);
        });

        return response;

    } catch (error) {
        console.error('Worker error:', error);
        
        const errorResponse = new Response(JSON.stringify({ 
            message: 'Internal server error',
            error: error.message,
            path: path,
            method: method
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });

        // Add CORS headers to error response
        Object.entries(corsHeaders).forEach(([key, value]) => {
            errorResponse.headers.set(key, value);
        });

        return errorResponse;
    }
}
