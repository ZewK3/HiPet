// HiPet Backend with D1 Database and R2 Storage - JavaScript Version
// This worker handles all API endpoints for the HiPet pet trading platform

// Global variables for this request
var DB;
var BUCKET;
var CACHE;
var JWT_SECRET;

// Declare globally available bindings for this request
function setupGlobals(env) {
    globalThis.DB = env.DB;
    globalThis.BUCKET = env.BUCKET;
    globalThis.CACHE = env.CACHE;
    globalThis.JWT_SECRET = env.JWT_SECRET || 'your-secret-key';
}

// Database migration function to ensure health_certificate column exists
async function ensureHealthCertificateColumn() {
    try {
        // Check if the health_certificate column exists by attempting to query it
        await globalThis.DB.prepare(`
            SELECT health_certificate FROM pets LIMIT 1
        `).first();
        
        console.log('✅ health_certificate column already exists');
        return true;
    } catch (error) {
        if (error.message.includes('no column named health_certificate')) {
            console.log('⚠️ health_certificate column missing, adding it...');
            try {
                // Add the health_certificate column
                await globalThis.DB.prepare(`
                    ALTER TABLE pets ADD COLUMN health_certificate BOOLEAN DEFAULT 0
                `).run();
                
                console.log('✅ Successfully added health_certificate column');
                return true;
            } catch (alterError) {
                console.error('❌ Failed to add health_certificate column:', alterError);
                return false;
            }
        } else {
            console.error('❌ Database error checking health_certificate column:', error);
            return false;
        }
    }
}

export default {
    async fetch(request, env, ctx) {
        return handleRequest(request, env, ctx);
    }
};

// ==============================================
// MAINTENANCE MODE MIDDLEWARE
// ==============================================

async function checkMaintenanceModeMiddleware() {
    try {
        if (!globalThis.DB) {
            console.error('Database not available for maintenance check');
            return null; // Allow request to continue if DB is not available
        }

        const maintenanceSetting = await globalThis.DB.prepare(`
            SELECT value FROM system_settings WHERE key = 'maintenance_mode'
        `).first();

        if (maintenanceSetting && maintenanceSetting.value === '1') {
            console.log('🛠️ Maintenance mode active - blocking API request');
            return new Response(JSON.stringify({
                success: false,
                message: 'Hệ thống đang bảo trì',
                error: 'MAINTENANCE_MODE_ACTIVE',
                maintenance_mode: true,
                timestamp: new Date().toISOString()
            }), {
                status: 503, // Service Unavailable
                headers: { 
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                }
            });
        }

        return null; // No maintenance mode, allow request to continue
    } catch (error) {
        console.error('Error checking maintenance mode:', error);
        return null; // Allow request to continue if check fails
    }
}

async function handleRequest(request, env, ctx) {
    // Validate environment variables
    console.log('Environment check:', {
        hasDB: !!env.DB,
        hasBUCKET: !!env.BUCKET,
        hasCACHE: !!env.CACHE,
        hasJWT_SECRET: !!env.JWT_SECRET
    });
    
    if (!env.DB) {
        console.error('Database not available in environment');
        return new Response(JSON.stringify({ 
            message: 'Cấu hình cơ sở dữ liệu không hợp lệ',
            error: 'DATABASE_NOT_CONFIGURED'
        }), {
            status: 500,
            headers: { 
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            }
        });
    }
    
    // Make environment variables available globally for this request
    globalThis.DB = env.DB;
    globalThis.BUCKET = env.BUCKET;
    globalThis.CACHE = env.CACHE;
    globalThis.JWT_SECRET = env.JWT_SECRET || 'your-secret-key';
    
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // CORS headers
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    // Handle preflight requests
    if (method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        let response;

        // Check maintenance mode for all API endpoints (except system/status)
        if (path.startsWith('/api') && path !== '/api/system/status' && path !== '/api/health') {
            const maintenanceCheck = await checkMaintenanceModeMiddleware();
            if (maintenanceCheck) {
                return maintenanceCheck; // Return maintenance response
            }
        }

        // Route handling
        if (path.startsWith('/api/auth/')) {
            response = await handleAuth(request, path, method);
        } else if (path.startsWith('/api/admin/')) {
            response = await handleAdmin(request, path, method);
        } else if (path.startsWith('/api/public/support/')) {
            // Public support endpoints (no auth required) for website users
            response = await handlePublicSupport(request, path, method);
        } else if (path.startsWith('/api/support/')) {
            response = await handleSupport(request, path, method);
        } else if (path.startsWith('/api/pets')) {
            response = await handlePets(request, path, method);
        } else if (path.startsWith('/api/users')) {
            response = await handleUsers(request, path, method);
        } else if (path.startsWith('/api/favorites')) {
            response = await handleFavorites(request, path, method);
        } else if (path.startsWith('/api/chat')) {
            response = await handleChat(request, path, method);
        } else if (path.startsWith('/api/wallet')) {
            response = await handleWallet(request, path, method);
        } else if (path.startsWith('/api/search')) {
            response = await handleSearch(request, path, method);
        } else if (path.startsWith('/api/ads')) {
            response = await handleAds(request, path, method);
        } else if (path.startsWith('/api/upload')) {
            response = await handleUpload(request, path, method);
        } else if (path === '/api/knowledge-base' && method === 'GET') {
            // Public knowledge base endpoint
            response = await getPublicKnowledgeBase(request);
        } else if (path === '/api/health') {
            response = new Response(JSON.stringify({ 
                status: 'healthy', 
                timestamp: new Date().toISOString() 
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        } else if (path === '/api/system/status') {
            response = await handleSystemStatus(request, path, method);
        } else {
            response = new Response(JSON.stringify({ 
                message: 'Endpoint not found',
                path: path 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Add CORS headers to response
        Object.entries(corsHeaders).forEach(([key, value]) => {
            response.headers.set(key, value);
        });

        return response;
    } catch (error) {
        console.error('Worker error:', error);
        console.error('Error details:', {
            message: error instanceof Error ? error.message : 'Unknown error',
            stack: error instanceof Error ? error.stack : 'No stack trace',
            type: typeof error,
            request: {
                url: request.url,
                method: request.method,
                path: path
            }
        });
        
        const errorResponse = new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi đăng ký',
            error: 'INTERNAL_SERVER_ERROR',
            details: error instanceof Error ? error.message : 'Unknown error',
            path: path,
            method: request.method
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

// Authentication endpoints
async function handleAuth(request, path, method) {
    if (path === '/api/auth/login' && method === 'POST') {
        return await handleLogin(request);
    } else if (path === '/api/auth/register' && method === 'POST') {
        return await handleRegister(request);
    } else if (path === '/api/auth/logout' && method === 'POST') {
        return await handleLogout(request);
    } else if (path === '/api/auth/verify' && method === 'GET') {
        return await handleVerifyToken(request);
    }

    return new Response(JSON.stringify({ message: 'Auth endpoint not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleLogin(request) {
    try {
        const requestBody = await request.json();
        const { email, password, role } = requestBody;
        
        if (!email || !password) {
            return new Response(JSON.stringify({ 
                message: 'Email và mật khẩu là bắt buộc' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Get user from database with optional role filter
        let query = 'SELECT * FROM users WHERE email = ? AND is_deleted = 0';
        let params = [email];
        
        if (role) {
            query += ' AND role = ?';
            params.push(role);
        }
        
        const user = await globalThis.DB.prepare(query).bind(...params).first();
        
        if (!user) {
            const roleMessage = role ? ` với vai trò ${role}` : '';
            return new Response(JSON.stringify({ 
                message: `Email hoặc mật khẩu không đúng${roleMessage}` 
            }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Hash the input password and compare with stored hash
        const hashedPassword = await hashPassword(password);
        if (hashedPassword !== user.password) {
            return new Response(JSON.stringify({ 
                message: 'Email hoặc mật khẩu không đúng' 
            }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Update last activity
        await globalThis.DB.prepare('UPDATE users SET last_activity_at = datetime("now"), updated_at = datetime("now") WHERE id = ?')
            .bind(user.id).run();

        // Generate JWT token
        const token = await generateJWT({ 
            id: user.id, 
            email: user.email, 
            name: user.name,
            role: user.role
        });

        // Get current versions for cache management (per-user + global)
        const versions = {};
        
        try {
            // Get user-specific versions
            const userVersions = await globalThis.DB.prepare(`
                SELECT version_user, version_transaction, version_message, 
                       version_favorite, version_wallet
                FROM user_versions WHERE user_id = ?
            `).bind(user.id).first();
            
            if (userVersions) {
                versions.Version_User = userVersions.version_user.toString();
                versions.Version_Transaction = userVersions.version_transaction.toString();
                versions.Version_Message = userVersions.version_message.toString();
                versions.Version_Favorite = userVersions.version_favorite.toString();
                versions.Version_Wallet = userVersions.version_wallet.toString();
            } else {
                // Create user_versions entry if it doesn't exist
                await globalThis.DB.prepare(`
                    INSERT OR IGNORE INTO user_versions (user_id) VALUES (?)
                `).bind(user.id).run();
                
                versions.Version_User = '0.001';
                versions.Version_Transaction = '0.001';
                versions.Version_Message = '0.001';
                versions.Version_Favorite = '0.001';
                versions.Version_Wallet = '0.001';
            }
            
            // Get global pet version (affects all users)
            const petVersionResult = await globalThis.DB.prepare(
                'SELECT value FROM system_settings WHERE key = ?'
            ).bind('Version_Pet').first();
            versions.Version_Pet = petVersionResult ? petVersionResult.value : '0.001';
            
        } catch (error) {
            console.error('Error getting versions:', error);
            // Fallback versions
            versions.Version_User = '0.001';
            versions.Version_Pet = '0.001';
            versions.Version_Transaction = '0.001';
            versions.Version_Message = '0.001';
            versions.Version_Favorite = '0.001';
            versions.Version_Wallet = '0.001';
        }

        // Return user data without password
        const { password: _, ...userWithoutPassword } = user;
        
        return new Response(JSON.stringify({
            success: true,
            message: 'Đăng nhập thành công',
            user: userWithoutPassword,
            token,
            versions: versions
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Login error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi đăng nhập' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function handleRegister(request) {
    try {
        console.log('Registration request received');
        
        // Test database connection first
        try {
            await globalThis.DB.prepare('SELECT 1 as test').first();
            console.log('Database connection successful');
        } catch (dbError) {
            console.error('Database connection failed:', dbError);
            return new Response(JSON.stringify({ 
                message: 'Lỗi kết nối cơ sở dữ liệu',
                error: 'DATABASE_CONNECTION_FAILED',
                details: dbError instanceof Error ? dbError.message : 'Unknown database error'
            }), {
                status: 500,
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        // Check if users table exists
        try {
            await globalThis.DB.prepare('SELECT name FROM sqlite_master WHERE type="table" AND name="users"').first();
            console.log('Users table exists');
        } catch (tableError) {
            console.error('Users table check failed:', tableError);
            return new Response(JSON.stringify({ 
                message: 'Bảng users không tồn tại. Vui lòng khởi tạo database schema.',
                error: 'USERS_TABLE_NOT_FOUND',
                details: 'Run: wrangler d1 execute hipet-db --file=./schema-optimized.sql'
            }), {
                status: 500,
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        const requestBody = await request.json();
        
        console.log('Registration request body:', { 
            ...requestBody, 
            password: '[REDACTED]' 
        });
        
        const { name, email, password, phone, role } = requestBody;
        
        // Validate required fields
        if (!name || !email || !password) {
            console.log('Validation failed: missing required fields');
            return new Response(JSON.stringify({ 
                message: 'Tên, email và mật khẩu là bắt buộc',
                error: 'MISSING_REQUIRED_FIELDS'
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            console.log('Validation failed: invalid email format');
            return new Response(JSON.stringify({ 
                message: 'Email không đúng định dạng',
                error: 'INVALID_EMAIL_FORMAT'
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Validate password length
        if (password.length < 6) {
            console.log('Validation failed: password too short');
            return new Response(JSON.stringify({ 
                message: 'Mật khẩu phải có ít nhất 6 ký tự',
                error: 'PASSWORD_TOO_SHORT'
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        console.log('Checking for existing user');
        
        // Check if user already exists
        const existingUser = await globalThis.DB.prepare('SELECT id FROM users WHERE email = ? AND is_deleted = 0').bind(email).first();
        
        if (existingUser) {
            console.log('User already exists with email:', email);
            return new Response(JSON.stringify({ 
                message: 'Email đã được sử dụng',
                error: 'EMAIL_ALREADY_EXISTS'
            }), {
                status: 409,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        console.log('Creating new user');
        
        // Validate role if provided
        const validRoles = ['user', 'seller', 'buyer', 'admin', 'moderator', 'support', 'premium'];
        const userRole = role && validRoles.includes(role) ? role : 'user';
        
        // Hash password before storing
        const hashedPassword = await hashPassword(password);
        console.log('Password hashed successfully');
        
        // Insert new user with simplified query
        const userUuid = crypto.randomUUID();
        console.log('Generated UUID:', userUuid);
        
        const result = await globalThis.DB.prepare(`
            INSERT INTO users (
                uuid, name, email, password, phone, role, subscription_type, 
                balance, escrow_balance, is_active, trust_score, rating,
                marketing_consent, language_preference, timezone, currency_preference,
                created_at, updated_at, version
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'), 1)
        `).bind(
            userUuid, name, email, hashedPassword, phone || null, userRole, 'free',
            0, 0, 1, 100, 5.0,
            1, 'vi', 'Asia/Ho_Chi_Minh', 'VND'
        ).run();

        console.log('Database insert result:', result);

        if (!result.success) {
            console.error('Database insert failed:', result);
            throw new Error(`Database insert failed: ${JSON.stringify(result)}`);
        }

        console.log('User created successfully, retrieving user data');
        
        // Get the created user
        const user = await globalThis.DB.prepare('SELECT * FROM users WHERE id = ? AND is_deleted = 0').bind(result.meta.last_row_id).first();
        
        if (!user) {
            console.error('Failed to retrieve created user with ID:', result.meta.last_row_id);
            throw new Error('Failed to retrieve created user');
        }

        console.log('User retrieved successfully, generating JWT');

        // Generate JWT token
        const token = await generateJWT({ 
            id: user.id, 
            email: user.email, 
            name: user.name 
        });

        console.log('JWT generated successfully');

        // Return user data without password
        const { password: _, ...userWithoutPassword } = user;
        
        console.log('Registration completed successfully for user:', user.email);
        
        return new Response(JSON.stringify({
            message: 'Đăng ký thành công',
            user: userWithoutPassword,
            token
        }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Register error:', error);
        
        // Return detailed error for debugging
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const errorStack = error instanceof Error ? error.stack : 'No stack trace';
        
        console.error('Full error details:', {
            message: errorMessage,
            stack: errorStack,
            type: typeof error,
            error: error
        });
        
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi đăng ký',
            error: 'REGISTRATION_FAILED',
            details: errorMessage,
            debug: errorStack ? errorStack.substring(0, 500) : 'No stack trace available'
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function handleLogout(request) {
    // In a stateless JWT system, logout is handled client-side
    // You could implement token blacklisting here if needed
    return new Response(JSON.stringify({ message: 'Đăng xuất thành công' }), {
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleVerifyToken(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        
        if (!user) {
            return new Response(JSON.stringify({ 
                success: false,
                valid: false,
                message: 'Token không hợp lệ' 
            }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Get updated user data
        const userData = await globalThis.DB.prepare('SELECT * FROM users WHERE id = ? AND is_deleted = 0').bind(user.id).first();
        
        if (!userData) {
            return new Response(JSON.stringify({ 
                success: false,
                valid: false,
                message: 'Người dùng không tồn tại' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Get current versions for cache management (per-user + global)
        const versions = {};
        
        try {
            // Get user-specific versions
            const userVersions = await globalThis.DB.prepare(`
                SELECT version_user, version_transaction, version_message, 
                       version_favorite, version_wallet
                FROM user_versions WHERE user_id = ?
            `).bind(userData.id).first();
            
            if (userVersions) {
                versions.Version_User = userVersions.version_user.toString();
                versions.Version_Transaction = userVersions.version_transaction.toString();
                versions.Version_Message = userVersions.version_message.toString();
                versions.Version_Favorite = userVersions.version_favorite.toString();
                versions.Version_Wallet = userVersions.version_wallet.toString();
            } else {
                // Create user_versions entry if it doesn't exist
                await globalThis.DB.prepare(`
                    INSERT OR IGNORE INTO user_versions (user_id) VALUES (?)
                `).bind(userData.id).run();
                
                versions.Version_User = '0.001';
                versions.Version_Transaction = '0.001';
                versions.Version_Message = '0.001';
                versions.Version_Favorite = '0.001';
                versions.Version_Wallet = '0.001';
            }
            
            // Get global pet version (affects all users)
            const petVersionResult = await globalThis.DB.prepare(
                'SELECT value FROM system_settings WHERE key = ?'
            ).bind('Version_Pet').first();
            versions.Version_Pet = petVersionResult ? petVersionResult.value : '0.001';
            
        } catch (error) {
            console.error('Error getting versions:', error);
            // Fallback versions
            versions.Version_User = '0.001';
            versions.Version_Pet = '0.001';
            versions.Version_Transaction = '0.001';
            versions.Version_Message = '0.001';
            versions.Version_Favorite = '0.001';
            versions.Version_Wallet = '0.001';
        }

        // Return user data without password + versions
        const { password: _, ...userWithoutPassword } = userData;
        
        return new Response(JSON.stringify({
            success: true,
            valid: true,
            message: 'Token hợp lệ',
            user: userWithoutPassword,
            versions: versions
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Verify token error:', error);
        return new Response(JSON.stringify({ 
            success: false,
            valid: false,
            message: 'Có lỗi xảy ra khi xác thực token' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Pets endpoints
async function handlePets(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 2) { // /api/pets
            return await getPets(request);
        } else if (segments.length === 3) { // /api/pets/{id}
            const petId = segments[2];
            return await getPetById(request, petId);
        } else if (segments.length === 4) {
            if (segments[2] === 'featured') { // /api/pets/featured
                return await getFeaturedPets(request);
            } else if (segments[2] === 'recent') { // /api/pets/recent
                return await getRecentPets(request);
            } else { // /api/pets/{id}/images
                const petId = segments[2];
                if (segments[3] === 'images') {
                    return await getPetImages(petId);
                }
            }
        }
    } else if (method === 'POST') {
        if (segments.length === 2) { // /api/pets
            return await createPet(request);
        } else if (segments.length === 4 && segments[3] === 'favorite') { // /api/pets/{id}/favorite
            const petId = segments[2];
            return await toggleFavorite(request, petId);
        } else if (segments.length === 4 && segments[3] === 'view') { // /api/pets/{id}/view
            const petId = segments[2];
            return await updatePetViewCount(petId);
        }
    }

    return new Response(JSON.stringify({ message: 'Pets endpoint not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function getPets(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const category = url.searchParams.get('category');
        const type = url.searchParams.get('type');
        const minPrice = url.searchParams.get('minPrice');
        const maxPrice = url.searchParams.get('maxPrice');
        const location = url.searchParams.get('location');
        const breed = url.searchParams.get('breed');
        const age = url.searchParams.get('age');
        const gender = url.searchParams.get('gender');
        const search = url.searchParams.get('search');
        const sellerId = url.searchParams.get('seller_id');
        const status = url.searchParams.get('status');

        // Get current user if authenticated
        let currentUser = null;
        try {
            currentUser = await verifyJWTFromRequest(request);
        } catch (error) {
            // User not authenticated, continue without user context
        }

        const offset = (page - 1) * limit;

        // Build query with favorites count and user-specific favorite status
        let query = `
            SELECT p.*, u.name as seller_name, u.rating as seller_rating,
                   (SELECT COUNT(*) FROM favorites f WHERE f.pet_id = p.id) as favorites`;
        
        if (currentUser) {
            query += `,
                   (SELECT COUNT(*) FROM favorites f WHERE f.pet_id = p.id AND f.user_id = ?) as is_favorited`;
        } else {
            query += `,
                   0 as is_favorited`;
        }
        
        query += `
            FROM pets p 
            LEFT JOIN users u ON p.user_id = u.id 
            WHERE p.status != 'deleted' AND u.is_deleted = 0
        `;
        
        const params = [];
        
        // Add current user ID for favorite status check if authenticated
        if (currentUser) {
            params.push(currentUser.id);
        }
        
        // Add status filter (default to 'available' if not specified and no seller_id)
        if (status) {
            query += ' AND p.status = ?';
            params.push(status);
        } else if (!sellerId) {
            query += ' AND p.status = ?';
            params.push('available');
        }
        
        // Add seller filter
        if (sellerId) {
            query += ' AND p.user_id = ?';
            params.push(sellerId);
        }
        
        if (category) {
            query += ' AND p.category = ?';
            params.push(category);
        }
        
        if (type) {
            query += ' AND p.type LIKE ?';
            params.push(`%${type}%`);
        }
        
        if (breed) {
            query += ' AND p.breed LIKE ?';
            params.push(`%${breed}%`);
        }
        
        if (minPrice) {
            query += ' AND p.price >= ?';
            params.push(parseFloat(minPrice));
        }
        
        if (maxPrice) {
            query += ' AND p.price <= ?';
            params.push(parseFloat(maxPrice));
        }
        
        if (location) {
            query += ' AND (p.location LIKE ? OR p.city LIKE ?)';
            params.push(`%${location}%`, `%${location}%`);
        }
        
        if (age) {
            query += ' AND p.age <= ?';
            params.push(parseInt(age));
        }
        
        if (gender) {
            query += ' AND p.gender = ?';
            params.push(gender);
        }
        
        if (search) {
            query += ' AND (p.name LIKE ? OR p.description LIKE ? OR p.breed LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        
        query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        console.log('Executing pets query:', query);
        console.log('Query params:', params);

        const petsResult = await globalThis.DB.prepare(query).bind(...params).all();
        let pets = petsResult.results || [];

        // Get images for each pet from pet_images table
        for (let pet of pets) {
            const petImages = await globalThis.DB.prepare(`
                SELECT url as image_url, alt_text, is_primary, display_order as sort_order,
                       file_size, mime_type as image_type, width, height
                FROM pet_images 
                WHERE pet_id = ? 
                ORDER BY is_primary DESC, display_order ASC
            `).bind(pet.id).all();
            
            pet.images = petImages.results || [];
            
            // Convert is_favorited count to boolean
            pet.is_favorited = pet.is_favorited > 0;
        }

        // Get total count for pagination
        let countQuery = `
            SELECT COUNT(*) as total 
            FROM pets p 
            LEFT JOIN users u ON p.user_id = u.id 
            WHERE p.status != 'deleted' AND u.is_deleted = 0
        `;
        
        const countParams = [];
        
        // Add status filter (default to 'available' if not specified and no seller_id)
        if (status) {
            countQuery += ' AND p.status = ?';
            countParams.push(status);
        } else if (!sellerId) {
            countQuery += ' AND p.status = ?';
            countParams.push('available');
        }
        
        // Add seller filter
        if (sellerId) {
            countQuery += ' AND p.user_id = ?';
            countParams.push(sellerId);
        }
        
        if (category) {
            countQuery += ' AND p.category = ?';
            countParams.push(category);
        }
        
        if (type) {
            countQuery += ' AND p.type LIKE ?';
            countParams.push(`%${type}%`);
        }
        
        if (breed) {
            countQuery += ' AND p.breed LIKE ?';
            countParams.push(`%${breed}%`);
        }
        
        if (minPrice) {
            countQuery += ' AND p.price >= ?';
            countParams.push(parseFloat(minPrice));
        }
        
        if (maxPrice) {
            countQuery += ' AND p.price <= ?';
            countParams.push(parseFloat(maxPrice));
        }
        
        if (location) {
            countQuery += ' AND (p.location LIKE ? OR p.city LIKE ?)';
            countParams.push(`%${location}%`, `%${location}%`);
        }
        
        if (age) {
            countQuery += ' AND p.age <= ?';
            countParams.push(parseInt(age));
        }
        
        if (gender) {
            countQuery += ' AND p.gender = ?';
            countParams.push(gender);
        }
        
        if (search) {
            countQuery += ' AND (p.name LIKE ? OR p.description LIKE ? OR p.breed LIKE ?)';
            countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        const countResult = await globalThis.DB.prepare(countQuery).bind(...countParams).first();
        const total = countResult.total || 0;

        return new Response(JSON.stringify({
            pets,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get pets error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy danh sách thú cưng',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function getPetById(request, petId) {
    try {
        // Get current user if authenticated
        let currentUser = null;
        try {
            currentUser = await verifyJWTFromRequest(request);
        } catch (error) {
            // User not authenticated, continue without user context
        }

        let query = `
            SELECT p.*, u.name as seller_name, u.rating as seller_rating, u.phone as seller_phone,
                   (SELECT COUNT(*) FROM favorites f WHERE f.pet_id = p.id) as favorites`;
        
        if (currentUser) {
            query += `,
                   (SELECT COUNT(*) FROM favorites f WHERE f.pet_id = p.id AND f.user_id = ?) as is_favorited`;
        } else {
            query += `,
                   0 as is_favorited`;
        }
        
        query += `
            FROM pets p 
            LEFT JOIN users u ON p.user_id = u.id 
            WHERE p.id = ? AND p.status != 'deleted' AND u.is_deleted = 0
        `;

        const params = [];
        if (currentUser) {
            params.push(currentUser.id, petId);
        } else {
            params.push(petId);
        }

        const pet = await globalThis.DB.prepare(query).bind(...params).first();

        if (!pet) {
            return new Response(JSON.stringify({ 
                message: 'Không tìm thấy thú cưng' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Get images from pet_images table
        const petImages = await globalThis.DB.prepare(`
            SELECT url as image_url, alt_text, is_primary, display_order as sort_order,
                   file_size, mime_type as image_type, width, height
            FROM pet_images 
            WHERE pet_id = ? 
            ORDER BY is_primary DESC, display_order ASC
        `).bind(petId).all();

        pet.images = petImages.results || [];

        // Convert is_favorited count to boolean
        pet.is_favorited = pet.is_favorited > 0;

        // Update view count
        await globalThis.DB.prepare('UPDATE pets SET view_count = view_count + 1, updated_at = datetime("now"), version = version + 1 WHERE id = ? AND status != \'deleted\'').bind(petId).run();

        return new Response(JSON.stringify(pet), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get pet by ID error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy thông tin thú cưng' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function getPetImages(petId) {
    try {
        const images = await globalThis.DB.prepare(`
            SELECT url as image_url, alt_text, is_primary, display_order as sort_order,
                   file_size, mime_type as image_type, width, height, storage_key as image_key
            FROM pet_images 
            WHERE pet_id = ? 
            ORDER BY is_primary DESC, display_order ASC
        `).bind(petId).all();

        return new Response(JSON.stringify({
            images: images.results || []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get pet images error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy hình ảnh thú cưng' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function toggleFavorite(request, petId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Check if pet exists
        const pet = await globalThis.DB.prepare('SELECT * FROM pets WHERE id = ? AND status != \'deleted\'').bind(petId).first();
        if (!pet) {
            return new Response(JSON.stringify({ message: 'Pet not found' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Check if already favorited
        const existingFavorite = await globalThis.DB.prepare(
            'SELECT * FROM favorites WHERE user_id = ? AND pet_id = ?'
        ).bind(user.id, petId).first();

        if (existingFavorite) {
            // Remove from favorites
            await globalThis.DB.prepare('DELETE FROM favorites WHERE user_id = ? AND pet_id = ?')
                .bind(user.id, petId).run();
            
            return new Response(JSON.stringify({ 
                message: 'Removed from favorites',
                favorited: false 
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        } else {
            // Add to favorites
            await globalThis.DB.prepare('INSERT INTO favorites (user_id, pet_id, created_at) VALUES (?, ?, datetime("now"))')
                .bind(user.id, petId).run();
            
            return new Response(JSON.stringify({ 
                message: 'Added to favorites',
                favorited: true 
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }
    } catch (error) {
        console.error('Toggle favorite error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error toggling favorite' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function updatePetViewCount(petId) {
    try {
        // Update views field to match database schema
        await globalThis.DB.prepare(`
            UPDATE pets 
            SET view_count = COALESCE(view_count, 0) + 1, 
                updated_at = datetime('now') 
            WHERE id = ? AND status != 'deleted'
        `).bind(petId).run();

        return new Response(JSON.stringify({ 
            message: 'View count updated' 
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update view count error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error updating view count' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function getFeaturedPets(request) {
    try {
        const url = new URL(request.url);
        const limit = parseInt(url.searchParams.get('limit') || '6');

        const pets = await globalThis.DB.prepare(`
            SELECT p.*, u.name as seller_name, u.rating as seller_rating
            FROM pets p 
            LEFT JOIN users u ON p.user_id = u.id 
            WHERE p.status = 'available' AND u.is_deleted = 0
            ORDER BY p.view_count DESC, p.created_at DESC 
            LIMIT ?
        `).bind(limit).all();

        return new Response(JSON.stringify({
            pets: pets.results || []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get featured pets error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy thú cưng nổi bật',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function getRecentPets(request) {
    try {
        const url = new URL(request.url);
        const limit = parseInt(url.searchParams.get('limit') || '6');

        const pets = await globalThis.DB.prepare(`
            SELECT p.*, u.name as seller_name, u.rating as seller_rating
            FROM pets p 
            LEFT JOIN users u ON p.user_id = u.id 
            WHERE p.status = 'available' AND u.is_deleted = 0
            ORDER BY p.created_at DESC 
            LIMIT ?
        `).bind(limit).all();

        return new Response(JSON.stringify({
            pets: pets.results || []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get recent pets error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy thú cưng mới nhất',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function searchPets(request) {
    try {
        const url = new URL(request.url);
        const searchTerm = url.searchParams.get('search') || url.searchParams.get('q') || '';
        const category = url.searchParams.get('category');
        const minPrice = url.searchParams.get('minPrice');
        const maxPrice = url.searchParams.get('maxPrice');
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const offset = (page - 1) * limit;

        let query = `
            SELECT p.*, u.name as seller_name, u.rating as seller_rating
            FROM pets p 
            LEFT JOIN users u ON p.user_id = u.id 
            WHERE p.status = 'available' AND u.is_deleted = 0
        `;
        
        const params = [];
        
        if (searchTerm) {
            query += ` AND (p.name LIKE ? OR p.description LIKE ? OR p.breed LIKE ?)`;
            const searchPattern = `%${searchTerm}%`;
            params.push(searchPattern, searchPattern, searchPattern);
        }
        
        if (category) {
            query += ` AND p.species = ?`;
            params.push(category);
        }
        
        if (minPrice) {
            query += ` AND p.price >= ?`;
            params.push(minPrice);
        }
        
        if (maxPrice) {
            query += ` AND p.price <= ?`;
            params.push(maxPrice);
        }
        
        query += ` ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const petsResult = await globalThis.DB.prepare(query).bind(...params).all();
        const pets = petsResult.results || [];

        return new Response(JSON.stringify({
            success: true,
            pets,
            pagination: {
                page,
                limit,
                total: pets.length
            }
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Search pets error:', error);
        return new Response(JSON.stringify({ 
            success: false,
            message: 'Có lỗi xảy ra khi tìm kiếm thú cưng',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function updatePet(request, petId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ 
                message: 'Unauthorized' 
            }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const pet = await globalThis.DB.prepare('SELECT * FROM pets WHERE id = ?').bind(petId).first();
        if (!pet || pet.user_id !== user.id) {
            return new Response(JSON.stringify({ 
                message: 'Không tìm thấy thú cưng hoặc bạn không có quyền chỉnh sửa' 
            }), {
                status: 403,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const requestBody = await request.json();
        const { name, description, price, status } = requestBody;

        await globalThis.DB.prepare(`
            UPDATE pets SET 
                name = COALESCE(?, name),
                description = COALESCE(?, description),
                price = COALESCE(?, price),
                status = COALESCE(?, status),
                updated_at = datetime('now'),
                version = version + 1
            WHERE id = ?
        `).bind(name, description, price, status, petId).run();

        const updatedPet = await globalThis.DB.prepare('SELECT * FROM pets WHERE id = ?').bind(petId).first();

        return new Response(JSON.stringify({
            message: 'Cập nhật thú cưng thành công',
            pet: updatedPet
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update pet error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi cập nhật thú cưng' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function deletePet(request, petId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ 
                message: 'Unauthorized' 
            }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const pet = await globalThis.DB.prepare('SELECT * FROM pets WHERE id = ?').bind(petId).first();
        if (!pet || pet.user_id !== user.id) {
            return new Response(JSON.stringify({ 
                message: 'Không tìm thấy thú cưng hoặc bạn không có quyền xóa' 
            }), {
                status: 403,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        await globalThis.DB.prepare(`
            UPDATE pets SET 
                status = 'deleted',
                updated_at = datetime('now')
            WHERE id = ?
        `).bind(petId).run();

        return new Response(JSON.stringify({
            message: 'Xóa thú cưng thành công'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Delete pet error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi xóa thú cưng' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Helper function to upload a single image file
async function uploadImageFile(file, petId, user) {
    try {
        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            return { success: false, error: 'Chỉ chấp nhận file ảnh (JPEG, PNG, GIF, WebP)' };
        }

        // Validate file size (max 10MB)
        if (file.size > 10 * 1024 * 1024) {
            return { success: false, error: 'File quá lớn, tối đa 10MB' };
        }

        // Generate unique filename
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2);
        const extension = file.name.split('.').pop();
        const fileName = `pets/${petId || 'temp'}_${timestamp}_${random}.${extension}`;

        if (globalThis.BUCKET) {
            // Upload to R2
            await globalThis.BUCKET.put(fileName, file.stream(), {
                httpMetadata: {
                    contentType: file.type
                }
            });

            const imageUrl = `https://cdn.zewk.fun/${fileName}`;
            return {
                success: true,
                image_url: imageUrl,
                file_key: fileName
            };
        } else {
            // Fallback: base64
            const arrayBuffer = await file.arrayBuffer();
            const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
            const dataUrl = `data:${file.type};base64,${base64}`;

            return {
                success: true,
                image_url: dataUrl,
                file_key: null
            };
        }
    } catch (error) {
        console.error('Upload image file error:', error);
        return { success: false, error: 'Failed to upload image' };
    }
}

async function createPet(request) {
    try {
        // Ensure health_certificate column exists before proceeding
        const migrationSuccess = await ensureHealthCertificateColumn();
        if (!migrationSuccess) {
            console.warn('⚠️ Database migration failed, but continuing with pet creation...');
        }

        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Only support FormData - no JSON support
        const contentType = request.headers.get('content-type');
        if (!contentType || !contentType.includes('multipart/form-data')) {
            return new Response(JSON.stringify({ 
                message: 'Chỉ hỗ trợ FormData (multipart/form-data). Vui lòng gửi dữ liệu và hình ảnh cùng lúc.' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Handle FormData with files
        const formData = await request.formData();
        
        // Extract text fields
        const requestData = {
            name: formData.get('name'),
            type: formData.get('type'),
            breed: formData.get('breed'),
            gender: formData.get('gender'),
            age: formData.get('age'),
            age_unit: formData.get('age_unit'),
            description: formData.get('description'),
            price: formData.get('price'),
            currency: formData.get('currency'),
            location: formData.get('location'),
            city: formData.get('city'),
            vaccination_status: formData.get('vaccination_status'),
            health_certificate: formData.get('health_certificate'),
            category: formData.get('category'),
            tags: formData.get('tags'),
            size_category: formData.get('size_category'),
            negotiable: formData.get('negotiable')
        };

        // Handle image files
        const uploadedImages = [];
        const imageFiles = formData.getAll('images');
        for (let i = 0; i < imageFiles.length; i++) {
            const file = imageFiles[i];
            if (file && file instanceof File && file.size > 0) {
                // Upload each image
                const uploadResult = await uploadImageFile(file, 'temp', user);
                if (uploadResult.success) {
                    uploadedImages.push({
                        url: uploadResult.image_url,
                        key: uploadResult.file_key,
                        file_size: file.size,
                        image_type: file.type,
                        alt_text: file.name
                    });
                }
            }
        }

        const {
            name, type, breed, gender, age, age_unit, description, 
            price, currency, location, city, vaccination_status, 
            health_certificate, category, tags, size_category, negotiable
        } = requestData;

        // Validate required fields
        if (!name || !type || !price) {
            return new Response(JSON.stringify({ 
                message: 'Tên, loại và giá là bắt buộc' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Log parameters for debugging
        console.log('Creating pet with params:', {
            name, type, breed, gender, age, age_unit, description, 
            price, currency, location, city, vaccination_status, 
            health_certificate, category, tags, size_category, negotiable
        });

        // Generate UUID for pet
        const petUuid = crypto.randomUUID();

        // Ensure user.id exists
        if (!user.id) {
            throw new Error('User ID is undefined');
        }

        // Prepare bind parameters with explicit null handling
        const bindParams = [
            petUuid, 
            user.id, 
            name, 
            type, 
            breed || null, 
            gender || 'unknown',
            age || 0, 
            age_unit || 'months', 
            description || null, 
            price, 
            currency || 'VND', 
            'pending', // New pets start as pending for moderation
            location || null, 
            city || null,
            vaccination_status || 'unknown', 
            health_certificate ? 1 : 0,
            category || 'other', 
            tags || null, 
            size_category || 'medium',
            negotiable !== undefined ? (negotiable ? 1 : 0) : 1
        ];

        console.log('Bind parameters:', bindParams);

        // Insert new pet (without images field)
        const result = await globalThis.DB.prepare(`
            INSERT INTO pets (
                uuid, user_id, name, species, breed, gender, age_months, 
                description, price, currency, status, location,
                vaccination_status, health_certificate,
                view_count, favorite_count, created_at, updated_at, version
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, datetime('now'), datetime('now'), 1)
        `).bind(
            petUuid, 
            user.id, 
            name, 
            type, // species in schema
            breed || null, 
            gender || 'unknown',
            age || 0, // age_months in schema
            description || null, 
            price, 
            currency || 'VND', 
            'pending', // New pets start as pending for moderation
            location || null,
            vaccination_status || 'unknown', 
            health_certificate ? 1 : 0
        ).run();

        if (!result.success) {
            throw new Error('Failed to create pet');
        }

        const petId = result.meta.last_row_id;

        // Debug images data
        console.log('Images data received:', JSON.stringify(uploadedImages, null, 2));

        // Insert images into pet_images table if provided
        if (uploadedImages && Array.isArray(uploadedImages) && uploadedImages.length > 0) {
            console.log(`Processing ${uploadedImages.length} images for pet ${petId}`);
            for (let i = 0; i < uploadedImages.length; i++) {
                const image = uploadedImages[i];
                console.log(`Processing image ${i}:`, image);
                
                // Skip invalid images (empty objects or missing url)
                const imageUrl = image.url;
                if (!imageUrl || imageUrl.trim() === '') {
                    console.log(`Skipping invalid image at index ${i}:`, image);
                    continue;
                }
                
                // Update filename from temp to actual pet ID (since we only support FormData now)
                let finalImageUrl = imageUrl;
                let finalImageKey = image.key || '';
                
                if (finalImageKey.includes('temp_')) {
                    // Rename file to use actual pet ID
                    const newKey = finalImageKey.replace(/pets\/temp_/, `pets/${petId}_`);
                    if (globalThis.BUCKET && finalImageKey !== newKey) {
                        try {
                            // Copy to new key
                            const originalObject = await globalThis.BUCKET.get(finalImageKey);
                            if (originalObject) {
                                await globalThis.BUCKET.put(newKey, originalObject.body, {
                                    httpMetadata: originalObject.httpMetadata
                                });
                                // Delete old file
                                await globalThis.BUCKET.delete(finalImageKey);
                                finalImageKey = newKey;
                                finalImageUrl = `https://cdn.zewk.fun/${newKey}`;
                                console.log(`✅ Renamed file from ${finalImageKey} to ${newKey}`);
                            }
                        } catch (renameError) {
                            console.error('Failed to rename file:', renameError);
                        }
                    }
                }
                
                console.log(`Valid image found at index ${i}, URL: ${finalImageUrl}`);
                const imageUuid = crypto.randomUUID();
                
                await globalThis.DB.prepare(`
                    INSERT INTO pet_images (
                        pet_id, url, storage_key, is_primary, display_order,
                        alt_text, file_size, mime_type, width, height,
                        created_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
                `).bind(
                    petId, finalImageUrl, 
                    finalImageKey, 
                    i === 0 ? 1 : 0, // First image is primary
                    i, // Display order
                    image.alt_text || '', image.file_size || null,
                    image.image_type || null, null, null // width and height not available from upload
                ).run();
                
                console.log(`✅ Successfully inserted image ${i} for pet ${petId}`);
            }
            console.log(`✅ Finished processing all ${uploadedImages.length} images`);
        } else {
            console.log('No images provided or images array is empty');
        }

        // Get the created pet with images
        const pet = await globalThis.DB.prepare('SELECT * FROM pets WHERE id = ?').bind(petId).first();
        
        // Get images for the created pet
        const petImages = await globalThis.DB.prepare(`
            SELECT url as image_url, alt_text, is_primary, display_order as sort_order,
                   file_size, mime_type as image_type, width, height
            FROM pet_images 
            WHERE pet_id = ? 
            ORDER BY is_primary DESC, display_order ASC
        `).bind(petId).all();
        
        pet.images = petImages.results || [];

        return new Response(JSON.stringify({
            message: 'Thú cưng đã được tạo thành công',
            pet
        }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Create pet error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi tạo thú cưng',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Users endpoints
async function handleUsers(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 3 && segments[2] === 'top-sellers') { // /api/users/top-sellers
            return await getTopSellers(request);
        } else if (segments.length === 3) { // /api/users/{id}
            const userId = segments[2];
            return await getUserById(userId);
        }
    } else if (method === 'PUT') {
        if (segments.length === 3) { // /api/users/{id}
            const userId = segments[2];
            return await updateUser(request, userId);
        }
    } else if (method === 'POST') {
        if (segments.length === 4 && segments[3] === 'rate') { // /api/users/{id}/rate
            const userId = segments[2];
            return await rateUser(request, userId);
        }
    }

    return new Response(JSON.stringify({ message: 'Users endpoint not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function getTopSellers(request) {
    try {
        const url = new URL(request.url);
        const limit = parseInt(url.searchParams.get('limit') || '10');

        const sellers = await globalThis.DB.prepare(`
            SELECT u.id, u.name, u.rating, u.review_count, u.total_sales, u.avatar_url,
                   COUNT(p.id) as active_listings
            FROM users u
            LEFT JOIN pets p ON u.id = p.user_id AND p.status = 'available'
            WHERE u.is_active = 1 AND u.total_sales > 0
            GROUP BY u.id
            ORDER BY u.rating DESC, u.total_sales DESC
            LIMIT ?
        `).bind(limit).all();

        return new Response(JSON.stringify({
            sellers: sellers.results || []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get top sellers error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy top sellers',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function getUserById(userId) {
    try {
        console.log('Getting user by ID:', userId);
        
        // Basic validation
        if (!userId || isNaN(parseInt(userId))) {
            console.log('Invalid user ID:', userId);
            return new Response(JSON.stringify({ 
                message: 'ID người dùng không hợp lệ' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        // Get user data
        const user = await globalThis.DB.prepare('SELECT * FROM users WHERE id = ? AND is_deleted = 0').bind(parseInt(userId)).first();
        
        if (!user) {
            console.log('User not found:', userId);
            return new Response(JSON.stringify({ 
                message: 'Không tìm thấy người dùng' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        console.log('User found:', user.id, user.name);

        // Remove password from response
        const { password: _, ...userWithoutPassword } = user;
        
        // Get user's pets with images and favorites count
        console.log('Getting user pets for seller_id:', userId);
        let pets = [];
        try {
            const userPets = await globalThis.DB.prepare(`
                SELECT p.*, 
                       (SELECT COUNT(*) FROM favorites f WHERE f.pet_id = p.id) as favorites
                FROM pets p 
                WHERE p.user_id = ? AND p.status != 'deleted' 
                ORDER BY p.created_at DESC
            `).bind(parseInt(userId)).all();

            pets = userPets.results || [];
            console.log('Found pets:', pets.length);
        } catch (petsError) {
            console.error('Error getting pets:', petsError);
            // Continue without pets data
            pets = [];
        }

        // Get images for each pet
        try {
            for (let pet of pets) {
                const petImages = await globalThis.DB.prepare(`
                    SELECT url as image_url, alt_text, is_primary, display_order as sort_order,
                           file_size, mime_type as image_type, width, height
                    FROM pet_images 
                    WHERE pet_id = ? 
                    ORDER BY is_primary DESC, display_order ASC
                `).bind(pet.id).all();
                
                pet.images = petImages.results || [];
            }
            console.log('Loaded images for all pets');
        } catch (imagesError) {
            console.error('Error getting pet images:', imagesError);
            // Continue without images
        }

        // Get statistics
        let stats = {
            available_pets: 0,
            sold_pets: 0,
            total_pets: 0,
            total_views: 0,
            avg_rating: 0
        };
        
        try {
            const statsResult = await globalThis.DB.prepare(`
                SELECT 
                    COUNT(CASE WHEN status = 'available' THEN 1 END) as available_pets,
                    COUNT(CASE WHEN status = 'sold' THEN 1 END) as sold_pets,
                    COUNT(*) as total_pets,
                    SUM(views) as total_views
                FROM pets 
                WHERE user_id = ? AND status != 'deleted'
            `).bind(parseInt(userId)).first();
            
            if (statsResult) {
                stats = {
                    available_pets: statsResult.available_pets || 0,
                    sold_pets: statsResult.sold_pets || 0,
                    total_pets: statsResult.total_pets || 0,
                    total_views: statsResult.total_views || 0,
                    avg_rating: user.rating || 0  // Get rating from user table instead
                };
            }
            console.log('Calculated stats:', stats);
        } catch (statsError) {
            console.error('Error getting stats:', statsError);
            // Continue with default stats
        }
        
        console.log('Returning user data with', pets.length, 'pets and stats');
        
        return new Response(JSON.stringify({
            ...userWithoutPassword,
            pets: pets,
            stats: stats
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get user by ID error:', error);
        console.error('Error details:', {
            userId,
            message: error.message,
            stack: error.stack
        });
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy thông tin người dùng',
            error: error.message // Add error details in development
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function updateUser(request, userId) {
    let requestBody = null;
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user || user.id != userId) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        requestBody = await request.json();
        const {
            name, phone, location, address, bio, business_name,
            marketing_consent, language_preference, timezone, currency_preference
        } = requestBody;

        // Update user
        const result = await globalThis.DB.prepare(`
            UPDATE users SET 
                name = COALESCE(?, name),
                phone = COALESCE(?, phone),
                location = COALESCE(?, location),
                address = COALESCE(?, address),
                bio = COALESCE(?, bio),
                business_name = COALESCE(?, business_name),
                marketing_consent = COALESCE(?, marketing_consent),
                language_preference = COALESCE(?, language_preference),
                timezone = COALESCE(?, timezone),
                currency_preference = COALESCE(?, currency_preference),
                updated_at = datetime('now'),
                version = version + 1
            WHERE id = ? AND is_deleted = 0
        `).bind(
            name, phone, location, address, bio, business_name,
            marketing_consent, language_preference, timezone, currency_preference,
            userId
        ).run();

        if (!result.success) {
            throw new Error('Failed to update user');
        }

        // Get updated user
        const updatedUser = await globalThis.DB.prepare('SELECT * FROM users WHERE id = ? AND is_deleted = 0').bind(userId).first();
        const { password: _, ...userWithoutPassword } = updatedUser;

        return new Response(JSON.stringify({
            message: 'Cập nhật thông tin thành công',
            user: userWithoutPassword
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update user error:', error);
        console.error('Error details:', {
            message: error.message,
            stack: error.stack,
            userId: userId,
            requestBody: requestBody
        });
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi cập nhật thông tin người dùng',
            error: error.message
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function rateUser(request, userId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const requestBody = await request.json();
        const { rating, comment } = requestBody;

        // Validate rating
        if (!rating || rating < 1 || rating > 5) {
            return new Response(JSON.stringify({ 
                message: 'Đánh giá phải từ 1 đến 5 sao' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Check if target user exists
        const targetUser = await globalThis.DB.prepare('SELECT * FROM users WHERE id = ? AND is_deleted = 0').bind(userId).first();
        if (!targetUser) {
            return new Response(JSON.stringify({ 
                message: 'Không tìm thấy người dùng' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // For now, just return success (would need a reviews table for full implementation)
        return new Response(JSON.stringify({
            message: 'Đánh giá đã được gửi thành công'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Rate user error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi đánh giá người dùng' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Favorites endpoints
async function handleFavorites(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET' && segments.length === 2) { // /api/favorites
        return await getUserFavorites(request);
    } else if (method === 'POST' && segments.length === 3) { // /api/favorites/:petId
        return await toggleFavorite(request, segments[2]);
    } else if (method === 'DELETE' && segments.length === 3) { // /api/favorites/:petId
        return await removeFavorite(request, segments[2]);
    }

    return new Response(JSON.stringify({ message: 'Favorites endpoint not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function removeFavorite(request, petId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ 
                message: 'Unauthorized' 
            }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        await globalThis.DB.prepare(
            'DELETE FROM favorites WHERE user_id = ? AND pet_id = ?'
        ).bind(user.id, petId).run();

        return new Response(JSON.stringify({
            message: 'Đã xóa khỏi danh sách yêu thích',
            favorited: false
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Remove favorite error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error removing favorite' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function getUserFavorites(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const offset = (page - 1) * limit;

        // Get user's favorited pets with all pet details
        const favorites = await globalThis.DB.prepare(`
            SELECT p.*, u.name as seller_name, u.rating as seller_rating,
                   (SELECT COUNT(*) FROM favorites f2 WHERE f2.pet_id = p.id) as favorites_count,
                   1 as is_favorited,
                   f.created_at as favorited_at
            FROM favorites f
            JOIN pets p ON f.pet_id = p.id
            JOIN users u ON p.user_id = u.id
            WHERE f.user_id = ? AND p.status != 'deleted'
            ORDER BY f.created_at DESC
            LIMIT ? OFFSET ?
        `).bind(user.id, limit, offset).all();

        const favoritePets = favorites.results || [];

        // Get images for each pet
        for (let pet of favoritePets) {
            const petImages = await globalThis.DB.prepare(`
                SELECT url, alt_text, is_primary, display_order,
                       file_size, mime_type, width, height
                FROM pet_images 
                WHERE pet_id = ? 
                ORDER BY is_primary DESC, display_order ASC
            `).bind(pet.id).all();
            
            pet.images = petImages.results || [];
        }

        // Get total count for pagination
        const totalResult = await globalThis.DB.prepare(`
            SELECT COUNT(*) as total
            FROM favorites f
            JOIN pets p ON f.pet_id = p.id
            WHERE f.user_id = ? AND p.status != 'deleted'
        `).bind(user.id).first();

        const total = totalResult.total || 0;
        const totalPages = Math.ceil(total / limit);

        return new Response(JSON.stringify({
            favorites: favoritePets,
            pagination: {
                page: page,
                limit: limit,
                total: total,
                totalPages: totalPages,
                hasNext: page < totalPages,
                hasPrev: page > 1
            }
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get user favorites error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy danh sách yêu thích',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Chat endpoints
async function handleChat(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 3 && segments[2] === 'conversations') { // /api/chat/conversations
            return await getUserConversations(request);
        } else if (segments.length === 4) { // /api/chat/conversations/{id}
            const conversationId = segments[3];
            return await getConversationMessages(request, conversationId);
        }
    } else if (method === 'POST') {
        if (segments.length === 3 && segments[2] === 'conversations') { // /api/chat/conversations
            return await createConversation(request);
        } else if (segments.length === 5 && segments[4] === 'messages') { // /api/chat/conversations/{id}/messages
            const conversationId = segments[3];
            return await sendMessage(request, conversationId);
        }
    }

    return new Response(JSON.stringify({ message: 'Chat endpoint not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function getUserConversations(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const offset = (page - 1) * limit;

        // Get user's conversations with latest message and other participant info
        const conversations = await globalThis.DB.prepare(`
            SELECT 
                c.id,
                c.type,
                c.category as subject,
                c.status,
                c.created_at,
                c.updated_at,
                CASE 
                    WHEN c.user1_id = ? THEN u2.name 
                    ELSE u1.name 
                END as other_participant_name,
                CASE 
                    WHEN c.user1_id = ? THEN u2.avatar_url 
                    ELSE u1.avatar_url 
                END as other_participant_avatar,
                CASE 
                    WHEN c.user1_id = ? THEN c.user2_id 
                    ELSE c.user1_id 
                END as other_participant_id,
                m.content as last_message,
                m.created_at as last_message_time,
                m.sender_id as last_message_sender_id,
                (SELECT COUNT(*) 
                 FROM messages m2 
                 WHERE ((m2.sender_id = c.user1_id AND m2.receiver_id = c.user2_id) 
                        OR (m2.sender_id = c.user2_id AND m2.receiver_id = c.user1_id))
                   AND m2.receiver_id = ? 
                   AND m2.is_read = 0) as unread_count
            FROM conversations c
            LEFT JOIN users u1 ON c.user1_id = u1.id
            LEFT JOIN users u2 ON c.user2_id = u2.id
            LEFT JOIN messages m ON ((m.sender_id = c.user1_id AND m.receiver_id = c.user2_id) 
                                  OR (m.sender_id = c.user2_id AND m.receiver_id = c.user1_id))
                               AND m.created_at = (
                                   SELECT MAX(created_at) 
                                   FROM messages 
                                   WHERE ((sender_id = c.user1_id AND receiver_id = c.user2_id) 
                                          OR (sender_id = c.user2_id AND receiver_id = c.user1_id))
                               )
            WHERE (c.user1_id = ? OR c.user2_id = ?) AND c.status = 'active'
            ORDER BY COALESCE(m.created_at, c.created_at) DESC
            LIMIT ? OFFSET ?
        `).bind(user.id, user.id, user.id, user.id, user.id, user.id, limit, offset).all();

        // Get total count for pagination
        const totalResult = await globalThis.DB.prepare(`
            SELECT COUNT(*) as total
            FROM conversations c
            WHERE (c.user1_id = ? OR c.user2_id = ?) AND c.status = 'active'
        `).bind(user.id, user.id).first();

        const total = totalResult.total || 0;
        const totalPages = Math.ceil(total / limit);

        return new Response(JSON.stringify({
            conversations: conversations.results || [],
            pagination: {
                page: page,
                limit: limit,
                total: total,
                totalPages: totalPages,
                hasNext: page < totalPages,
                hasPrev: page > 1
            }
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get user conversations error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy danh sách hội thoại',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function getConversationMessages(request, conversationId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Verify user is part of this conversation
        const conversation = await globalThis.DB.prepare(`
            SELECT * FROM conversations 
            WHERE id = ? AND (user1_id = ? OR user2_id = ?) AND is_deleted = 0
        `).bind(conversationId, user.id, user.id).first();

        if (!conversation) {
            return new Response(JSON.stringify({ message: 'Conversation not found or access denied' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '50');
        const offset = (page - 1) * limit;

        // Get messages with sender info
        const messages = await globalThis.DB.prepare(`
            SELECT 
                m.*,
                u.name as sender_name,
                u.avatar_url as sender_avatar
            FROM messages m
            JOIN users u ON m.sender_id = u.id
            WHERE m.conversation_id = ? AND m.is_deleted = 0
            ORDER BY m.created_at DESC
            LIMIT ? OFFSET ?
        `).bind(conversationId, limit, offset).all();

        // Mark messages as read for the current user
        await globalThis.DB.prepare(`
            UPDATE messages 
            SET is_read = 1, read_at = datetime('now')
            WHERE conversation_id = ? AND sender_id != ? AND is_read = 0
        `).bind(conversationId, user.id).run();

        // Get total count for pagination
        const totalResult = await globalThis.DB.prepare(`
            SELECT COUNT(*) as total
            FROM messages 
            WHERE conversation_id = ? AND is_deleted = 0
        `).bind(conversationId).first();

        const total = totalResult.total || 0;
        const totalPages = Math.ceil(total / limit);

        return new Response(JSON.stringify({
            conversation: conversation,
            messages: (messages.results || []).reverse(), // Reverse to show oldest first
            pagination: {
                page: page,
                limit: limit,
                total: total,
                totalPages: totalPages,
                hasNext: page < totalPages,
                hasPrev: page > 1
            }
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get conversation messages error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy tin nhắn',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function createConversation(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const { participant_id, subject, initial_message } = await request.json();

        if (!participant_id) {
            return new Response(JSON.stringify({ message: 'Participant ID is required' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Check if conversation already exists between these users
        const existingConversation = await globalThis.DB.prepare(`
            SELECT id FROM conversations 
            WHERE ((user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?))
            AND type = 'direct' AND is_deleted = 0
        `).bind(user.id, participant_id, participant_id, user.id).first();

        if (existingConversation) {
            return new Response(JSON.stringify({
                message: 'Conversation already exists',
                conversation_id: existingConversation.id
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Create new conversation
        const conversationResult = await globalThis.DB.prepare(`
            INSERT INTO conversations (user1_id, user2_id, type, subject, status, created_at)
            VALUES (?, ?, 'direct', ?, 'active', datetime('now'))
        `).bind(user.id, participant_id, subject || 'Direct Message').run();

        const conversationId = conversationResult.lastRowId;

        // Send initial message if provided
        if (initial_message) {
            await globalThis.DB.prepare(`
                INSERT INTO messages (conversation_id, sender_id, content, created_at)
                VALUES (?, ?, ?, datetime('now'))
            `).bind(conversationId, user.id, initial_message).run();
        }

        return new Response(JSON.stringify({
            message: 'Conversation created successfully',
            conversation_id: conversationId
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Create conversation error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi tạo hội thoại',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function sendMessage(request, conversationId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Verify user is part of this conversation
        const conversation = await globalThis.DB.prepare(`
            SELECT * FROM conversations 
            WHERE id = ? AND (user1_id = ? OR user2_id = ?) AND is_deleted = 0
        `).bind(conversationId, user.id, user.id).first();

        if (!conversation) {
            return new Response(JSON.stringify({ message: 'Conversation not found or access denied' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const { content, message_type } = await request.json();

        if (!content || content.trim().length === 0) {
            return new Response(JSON.stringify({ message: 'Message content is required' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Insert message
        const messageResult = await globalThis.DB.prepare(`
            INSERT INTO messages (conversation_id, sender_id, content, message_type, created_at)
            VALUES (?, ?, ?, ?, datetime('now'))
        `).bind(conversationId, user.id, content.trim(), message_type || 'text').run();

        // Update conversation's updated_at timestamp
        await globalThis.DB.prepare(`
            UPDATE conversations 
            SET updated_at = datetime('now')
            WHERE id = ?
        `).bind(conversationId).run();

        return new Response(JSON.stringify({
            message: 'Message sent successfully',
            message_id: messageResult.lastRowId
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Send message error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi gửi tin nhắn',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Ads endpoints
async function handleAds(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET' && segments.length === 3 && segments[2] === 'active') {
        return await getActiveAds(request);
    } else if (method === 'POST' && segments.length === 4 && segments[3] === 'impression') {
        const adId = segments[2];
        return await recordAdImpression(request, adId);
    }

    return new Response(JSON.stringify({ message: 'Ads endpoint not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function getActiveAds(request) {
    try {
        // For now, return empty array since ads table might not exist
        return new Response(JSON.stringify({
            ads: []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get active ads error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy quảng cáo',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function recordAdImpression(request, adId) {
    try {
        // For now, just return success since ads table might not exist
        return new Response(JSON.stringify({
            message: 'Impression recorded'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Record ad impression error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi ghi nhận impression' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Wallet endpoints
async function handleWallet(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 3 && segments[2] === 'transactions') { // /api/wallet/transactions
            return await getWalletTransactions(request);
        } else if (segments.length === 3 && segments[2] === 'balance') { // /api/wallet/balance
            return await getWalletBalance(request);
        }
    } else if (method === 'POST') {
        if (segments.length === 3 && segments[2] === 'deposit') { // /api/wallet/deposit
            return await depositToWallet(request);
        } else if (segments.length === 3 && segments[2] === 'withdraw') { // /api/wallet/withdraw
            return await withdrawFromWallet(request);
        }
    }

    return new Response(JSON.stringify({ message: 'Wallet endpoint not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function getWalletTransactions(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const offset = (page - 1) * limit;

        // Get wallet transactions from database
        const transactions = await globalThis.DB.prepare(`
            SELECT * FROM wallet_transactions 
            WHERE user_id = ? 
            ORDER BY created_at DESC 
            LIMIT ? OFFSET ?
        `).bind(user.id, limit, offset).all();

        return new Response(JSON.stringify({
            transactions: transactions.results || [],
            pagination: {
                page,
                limit,
                total: transactions.results ? transactions.results.length : 0
            }
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get wallet transactions error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy lịch sử giao dịch',
            transactions: [] // Return empty array for frontend compatibility
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function getWalletBalance(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Get user balance from database
        const userData = await globalThis.DB.prepare('SELECT balance, escrow_balance FROM users WHERE id = ? AND is_deleted = 0').bind(user.id).first();

        return new Response(JSON.stringify({
            balance: userData?.balance || 0,
            escrow_balance: userData?.escrow_balance || 0,
            total_balance: (userData?.balance || 0) + (userData?.escrow_balance || 0)
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get wallet balance error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi lấy số dư ví',
            balance: 0,
            escrow_balance: 0,
            total_balance: 0
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function depositToWallet(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const requestBody = await request.json();
        const { amount, payment_method } = requestBody;

        if (!amount || amount <= 0) {
            return new Response(JSON.stringify({ 
                message: 'Số tiền phải lớn hơn 0' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // For now, just return success message (payment integration would be added later)
        return new Response(JSON.stringify({
            message: 'Yêu cầu nạp tiền đã được gửi',
            amount: amount,
            payment_method: payment_method || 'bank_transfer'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Deposit to wallet error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi nạp tiền' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function withdrawFromWallet(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const requestBody = await request.json();
        const { amount, bank_account } = requestBody;

        if (!amount || amount <= 0) {
            return new Response(JSON.stringify({ 
                message: 'Số tiền phải lớn hơn 0' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Check user balance
        const userData = await globalThis.DB.prepare('SELECT balance FROM users WHERE id = ? AND is_deleted = 0').bind(user.id).first();
        
        if (!userData || userData.balance < amount) {
            return new Response(JSON.stringify({ 
                message: 'Số dư không đủ để rút tiền' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // For now, just return success message (actual withdrawal processing would be added later)
        return new Response(JSON.stringify({
            message: 'Yêu cầu rút tiền đã được gửi',
            amount: amount,
            bank_account: bank_account
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Withdraw from wallet error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi rút tiền' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Search endpoints  
async function handleSearch(request, path, method) {
    return new Response(JSON.stringify({ message: 'Search endpoints not implemented yet' }), {
        status: 501,
        headers: { 'Content-Type': 'application/json' }
    });
}

// Upload endpoints
async function handleUpload(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'POST') {
        if (segments.length === 3 && segments[2] === 'avatar') { // /api/upload/avatar
            return await uploadAvatar(request);
        }
        // Removed /api/upload/image - use /api/pets with FormData instead
    }

    return new Response(JSON.stringify({ 
        message: 'Upload endpoint not found. Use /api/pets with FormData for pet images.' 
    }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function uploadAvatar(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const formData = await request.formData();
        const file = formData.get('avatar');
        
        if (!file || !(file instanceof File)) {
            return new Response(JSON.stringify({ 
                message: 'Không tìm thấy file avatar' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            return new Response(JSON.stringify({ 
                message: 'Chỉ chấp nhận file ảnh (JPEG, PNG, GIF, WebP)' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            return new Response(JSON.stringify({ 
                message: 'File quá lớn, tối đa 5MB' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Generate unique filename
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2);
        const extension = file.name.split('.').pop();
        const fileName = `avatars/${user.id}_${timestamp}_${random}.${extension}`;

        try {
            // Upload to R2 if available
            if (globalThis.BUCKET) {
                await globalThis.BUCKET.put(fileName, file.stream(), {
                    httpMetadata: {
                        contentType: file.type
                    }
                });

                // Generate public URL (adjust domain based on your R2 setup)
                const avatarUrl = `https://cdn.zewk.fun/${fileName}`;

                // Update user avatar URL in database
                await globalThis.DB.prepare(`
                    UPDATE users SET 
                        avatar_url = ?,
                        avatar_key = ?,
                        updated_at = datetime('now'),
                        version = version + 1
                    WHERE id = ? AND is_deleted = 0
                `).bind(avatarUrl, fileName, user.id).run();

                return new Response(JSON.stringify({
                    message: 'Upload avatar thành công',
                    avatar_url: avatarUrl,
                    file_key: fileName
                }), {
                    headers: { 'Content-Type': 'application/json' }
                });
            } else {
                // Fallback: Return base64 data URL if R2 is not available
                const arrayBuffer = await file.arrayBuffer();
                const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
                const dataUrl = `data:${file.type};base64,${base64}`;

                // Update user avatar URL in database
                await globalThis.DB.prepare(`
                    UPDATE users SET 
                        avatar_url = ?,
                        updated_at = datetime('now'),
                        version = version + 1
                    WHERE id = ? AND is_deleted = 0
                `).bind(dataUrl, user.id).run();

                return new Response(JSON.stringify({
                    message: 'Upload avatar thành công (base64)',
                    avatar_url: dataUrl,
                    file_key: null
                }), {
                    headers: { 'Content-Type': 'application/json' }
                });
            }
        } catch (uploadError) {
            console.error('Upload error:', uploadError);
            throw new Error('Failed to upload file');
        }
    } catch (error) {
        console.error('Upload avatar error:', error);
        return new Response(JSON.stringify({ 
            message: 'Có lỗi xảy ra khi upload avatar',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Password utility functions
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex;
}

// JWT utility functions
async function generateJWT(payload) {
    const header = {
        alg: 'HS256',
        typ: 'JWT'
    };

    const now = Math.floor(Date.now() / 1000);
    const jwtPayload = {
        ...payload,
        iat: now,
        exp: now + 7 * 24 * 60 * 60 // 7 days
    };

    const encodedHeader = btoa(JSON.stringify(header)).replace(/[+/]/g, char => char === '+' ? '-' : '_').replace(/=/g, '');
    const encodedPayload = btoa(JSON.stringify(jwtPayload)).replace(/[+/]/g, char => char === '+' ? '-' : '_').replace(/=/g, '');

    const signatureInput = `${encodedHeader}.${encodedPayload}`;
    
    const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(globalThis.JWT_SECRET),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    );

    const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signatureInput));
    const encodedSignature = btoa(String.fromCharCode(...new Uint8Array(signature)))
        .replace(/[+/]/g, char => char === '+' ? '-' : '_')
        .replace(/=/g, '');

    return `${signatureInput}.${encodedSignature}`;
}

async function verifyJWT(token) {
    try {
        const [encodedHeader, encodedPayload, encodedSignature] = token.split('.');
        
        if (!encodedHeader || !encodedPayload || !encodedSignature) {
            return null;
        }

        const signatureInput = `${encodedHeader}.${encodedPayload}`;
        
        const key = await crypto.subtle.importKey(
            'raw',
            new TextEncoder().encode(globalThis.JWT_SECRET),
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['verify']
        );

        const signature = new Uint8Array(
            atob(encodedSignature.replace(/[-_]/g, char => char === '-' ? '+' : '/'))
                .split('')
                .map(char => char.charCodeAt(0))
        );

        const isValid = await crypto.subtle.verify(
            'HMAC',
            key,
            signature,
            new TextEncoder().encode(signatureInput)
        );

        if (!isValid) {
            return null;
        }

        const payload = JSON.parse(
            atob(encodedPayload.replace(/[-_]/g, char => char === '-' ? '+' : '/'))
        );

        // Check expiration
        if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
            return null;
        }

        return payload;
    } catch (error) {
        console.error('JWT verification error:', error);
        return null;
    }
}

async function verifyJWTFromRequest(request) {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null;
    }

    const token = authHeader.substring(7);
    return await verifyJWT(token);
}

// Admin endpoints handler
async function handleAdmin(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    // Verify admin access
    const user = await verifyJWTFromRequest(request);
    if (!user || !['admin', 'moderator'].includes(user.role)) {
        return new Response(JSON.stringify({ message: 'Admin access required' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' }
        });
    }
    
    if (method === 'GET') {
        if (segments.length === 3 && segments[2] === 'dashboard') { // /api/admin/dashboard
            return await getAdminDashboard(request);
        } else if (segments.length === 3 && segments[2] === 'users') { // /api/admin/users
            return await getAdminUsers(request);
        } else if (segments.length === 4 && segments[2] === 'users') { // /api/admin/users/{id}
            const userId = segments[3];
            return await getAdminUserDetail(request, userId);
        } else if (segments.length === 3 && segments[2] === 'pets') { // /api/admin/pets
            return await getAdminPets(request);
        } else if (segments.length === 4 && segments[2] === 'pets') { // /api/admin/pets/{id}
            const petId = segments[3];
            return await getAdminPetDetail(request, petId);
        } else if (segments.length === 3 && segments[2] === 'transactions') { // /api/admin/transactions
            return await getAdminTransactions(request);
        }
    } else if (method === 'PUT') {
        if (segments.length === 4 && segments[2] === 'users') { // /api/admin/users/{id}
            const userId = segments[3];
            return await updateAdminUser(request, userId);
        } else if (segments.length === 4 && segments[2] === 'pets') { // /api/admin/pets/{id}
            const petId = segments[3];
            return await updateAdminPet(request, petId);
        } else if (segments.length === 5 && segments[2] === 'users' && segments[4] === 'status') { // /api/admin/users/{id}/status
            const userId = segments[3];
            return await updateUserStatus(request, userId);
        } else if (segments.length === 5 && segments[2] === 'pets' && segments[4] === 'status') { // /api/admin/pets/{id}/status
            const petId = segments[3];
            return await updatePetStatus(request, petId);
        }
    }

    return new Response(JSON.stringify({ message: 'Admin endpoint not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
    });
}

// Support endpoints handler
async function handleSupport(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    // Verify support access
    const user = await verifyJWTFromRequest(request);
    if (!user || !['admin', 'support'].includes(user.role)) {
        return new Response(JSON.stringify({ message: 'Support access required' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' }
        });
    }
    
    try {
        if (method === 'GET') {
            // Dashboard stats
            if (segments.length === 3 && segments[2] === 'dashboard-stats') {
                return await getSupportDashboard(request);
            }
            if (segments.length === 3 && segments[2] === 'dashboard') {
                return await getSupportDashboard(request);
            }
            // Support Rooms (for support portal)
            else if (segments.length === 3 && segments[2] === 'rooms') {
                return await getSupportRooms(request);
            }
            // Support Messages (for support portal)
            else if (segments.length === 3 && segments[2] === 'messages') {
                return await getSupportMessages(request);
            }
            // Chat endpoints
            else if (segments.length === 3 && segments[2] === 'chats') {
                return await getSupportChats(request);
            }
            // Recent activities
            else if (segments.length === 3 && segments[2] === 'recent-activities') {
                return await getSupportRecentActivities(request);
            }
            // Tickets
            else if (segments.length === 3 && segments[2] === 'tickets') {
                return await getSupportTickets(request);
            }
            else if (segments.length === 4 && segments[2] === 'tickets') {
                return await getSupportTicketDetail(request, segments[3]);
            }
            // Users management
            else if (segments.length === 3 && segments[2] === 'users') {
                return await getSupportUsers(request);
            }
            else if (segments.length === 4 && segments[2] === 'users') {
                return await getSupportUserDetail(request, segments[3]);
            }
            // Reports
            else if (segments.length === 3 && segments[2] === 'reports') {
                return await getSupportReports(request);
            }
            // Statistics
            else if (segments.length === 3 && segments[2] === 'stats') {
                return await getSupportStats(request);
            }
            // Knowledge Base
            else if (segments.length === 3 && segments[2] === 'knowledge') {
                return await getSupportKnowledgeBase(request);
            }
            // System monitoring
            else if (segments.length === 3 && segments[2] === 'system') {
                return await getSystemHealth(request);
            }
            // System status
            else if (segments.length === 4 && segments[2] === 'system' && segments[3] === 'status') {
                return await handleSystemStatus(request, path, method);
            }
            // Content moderation
            else if (segments.length === 3 && segments[2] === 'moderation') {
                return await getModerationQueue(request);
            }
            else if (segments.length === 4 && segments[2] === 'moderation' && segments[3] === 'pets') {
                return await getModerationPets(request);
            }
            else if (segments.length === 4 && segments[2] === 'moderation' && segments[3] === 'reviews') {
                return await getModerationReviews(request);
            }
        } else if (method === 'POST') {
            // Support Chat
            if (segments.length === 3 && segments[2] === 'chat') {
                return await handleSupportChat(request);
            }
            // Create support ticket
            else if (segments.length === 3 && segments[2] === 'ticket') {
                return await createSupportTicket(request);
            }
            // File upload for support
            else if (segments.length === 3 && segments[2] === 'upload') {
                return await handleSupportUpload(request);
            }
            // Create ticket (legacy)
            else if (segments.length === 3 && segments[2] === 'tickets') {
                return await createSupportTicket(request);
            }
            // Update support status
            else if (segments.length === 3 && segments[2] === 'status') {
                return await updateSupportStatus(request);
            }
            // Knowledge Base article
            else if (segments.length === 3 && segments[2] === 'knowledge') {
                return await createKnowledgeArticle(request);
            }
            // User actions (ban, verify, etc)
            else if (segments.length === 4 && segments[2] === 'users' && segments[3] === 'action') {
                return await handleUserAction(request);
            }
            // Content moderation actions
            else if (segments.length === 4 && segments[2] === 'moderation' && segments[3] === 'approve') {
                return await approveContent(request);
            }
            else if (segments.length === 4 && segments[2] === 'moderation' && segments[3] === 'reject') {
                return await rejectContent(request);
            }
        } else if (method === 'PUT') {
            // Update ticket
            if (segments.length === 4 && segments[2] === 'tickets') {
                return await updateSupportTicket(request, segments[3]);
            }
            // Update knowledge article
            else if (segments.length === 4 && segments[2] === 'knowledge') {
                return await updateKnowledgeArticle(request, segments[3]);
            }
        } else if (method === 'DELETE') {
            // Delete ticket
            if (segments.length === 4 && segments[2] === 'tickets') {
                return await deleteSupportTicket(request, segments[3]);
            }
            // Delete knowledge article
            else if (segments.length === 4 && segments[2] === 'knowledge') {
                return await deleteKnowledgeArticle(request, segments[3]);
            }
        }

        return new Response(JSON.stringify({ message: 'Support endpoint not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Support API error:', error);
        return new Response(JSON.stringify({ 
            message: 'Internal server error', 
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Public Support endpoints handler (no authentication required for website users)
async function handlePublicSupport(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    try {
        if (method === 'POST') {
            // POST /api/public/support/rooms - Create support room (no auth)
            if (segments.length === 4 && segments[3] === 'rooms') {
                return await createPublicSupportRoom(request);
            }
            // POST /api/public/support/messages - Send message from website (no auth)
            else if (segments.length === 4 && segments[3] === 'messages') {
                return await createPublicSupportMessage(request);
            }
        } else if (method === 'PATCH') {
            // PATCH /api/public/support/rooms/:roomId - Update room activity (no auth)
            if (segments.length === 5 && segments[3] === 'rooms') {
                return await updatePublicSupportRoom(request, segments[4]);
            }
        }

        return new Response(JSON.stringify({ message: 'Public support endpoint not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Public Support API error:', error);
        return new Response(JSON.stringify({ 
            message: 'Internal server error', 
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Admin Dashboard
async function getAdminDashboard(request) {
    try {
        // Get user statistics
        const userStats = await globalThis.DB.prepare(`
            SELECT 
                COUNT(*) as total_users,
                SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_users,
                SUM(CASE WHEN is_verified = 1 THEN 1 ELSE 0 END) as verified_users,
                AVG(trust_score) as avg_trust_score
            FROM users 
            WHERE is_deleted = 0
        `).first();

        // Get pet statistics
        const petStats = await globalThis.DB.prepare(`
            SELECT 
                COUNT(*) as total_pets,
                SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) as available_pets,
                SUM(CASE WHEN status = 'sold' THEN 1 ELSE 0 END) as sold_pets,
                AVG(price) as avg_price
            FROM pets 
            WHERE status != 'deleted'
        `).first();

        // Get transaction statistics (today)
        const transactionStats = await globalThis.DB.prepare(`
            SELECT 
                COUNT(*) as total_transactions,
                SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as total_revenue
            FROM transactions 
            WHERE date(created_at) = date('now')
        `).first();

        return new Response(JSON.stringify({
            userStats,
            petStats,
            transactionStats,
            timestamp: new Date().toISOString()
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Admin dashboard error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading dashboard',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get all users for admin
async function getAdminUsers(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '50');
        const search = url.searchParams.get('search');
        const role = url.searchParams.get('role');
        const status = url.searchParams.get('status');

        const offset = (page - 1) * limit;

        let query = `
            SELECT id, uuid, name, email, phone, role, subscription_type, 
                   balance, trust_score, rating, total_sales, total_purchases,
                   is_active, is_verified, created_at, last_activity_at
            FROM users 
            WHERE is_deleted = 0
        `;
        
        const params = [];
        
        if (search) {
            query += ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        
        if (role) {
            query += ' AND role = ?';
            params.push(role);
        }
        
        if (status === 'active') {
            query += ' AND is_active = 1';
        } else if (status === 'inactive') {
            query += ' AND is_active = 0';
        }
        
        query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const usersResult = await globalThis.DB.prepare(query).bind(...params).all();
        const users = usersResult.results || [];

        // Get total count
        let countQuery = 'SELECT COUNT(*) as total FROM users WHERE is_deleted = 0';
        const countParams = [];
        
        if (search) {
            countQuery += ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)';
            countParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        
        if (role) {
            countQuery += ' AND role = ?';
            countParams.push(role);
        }

        const countResult = await globalThis.DB.prepare(countQuery).bind(...countParams).first();
        const total = countResult.total || 0;

        return new Response(JSON.stringify({
            users,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get admin users error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading users',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get User Detail for Admin
async function getAdminUserDetail(request, userId) {
    try {
        const user = await globalThis.DB.prepare(`
            SELECT id, uuid, name, email, phone, role, subscription_type, 
                   balance, trust_score, rating, total_sales, total_purchases,
                   is_active, is_verified, created_at, last_activity_at, updated_at
            FROM users 
            WHERE id = ? AND is_deleted = 0
        `).bind(userId).first();

        if (!user) {
            return new Response(JSON.stringify({ 
                message: 'User not found' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response(JSON.stringify(user), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get admin user detail error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading user details',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Update User for Admin
async function updateAdminUser(request, userId) {
    try {
        const body = await request.json();
        const { name, email, phone, role, trust_score, is_active, is_verified } = body;

        // Check if user exists
        const existingUser = await globalThis.DB.prepare(`
            SELECT id FROM users WHERE id = ? AND is_deleted = 0
        `).bind(userId).first();

        if (!existingUser) {
            return new Response(JSON.stringify({ 
                message: 'User not found' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Update user
        await globalThis.DB.prepare(`
            UPDATE users SET 
                name = ?, 
                email = ?, 
                phone = ?, 
                role = ?, 
                trust_score = ?, 
                is_active = ?, 
                is_verified = ?, 
                updated_at = datetime('now')
            WHERE id = ?
        `).bind(
            name, email, phone, role, trust_score, 
            is_active, is_verified, userId
        ).run();

        return new Response(JSON.stringify({
            success: true,
            message: 'User updated successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update admin user error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error updating user',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get all pets for admin
async function getAdminPets(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '50');
        const status = url.searchParams.get('status');
        const search = url.searchParams.get('search');

        const offset = (page - 1) * limit;

        let query = `
            SELECT p.*, u.name as seller_name, u.email as seller_email
            FROM pets p 
            LEFT JOIN users u ON p.user_id = u.id 
            WHERE p.status != 'deleted'
        `;
        
        const params = [];
        
        if (status) {
            query += ' AND p.status = ?';
            params.push(status);
        }
        
        if (search) {
            query += ' AND (p.name LIKE ? OR p.type LIKE ? OR u.name LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        
        query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const petsResult = await globalThis.DB.prepare(query).bind(...params).all();
        let pets = petsResult.results || [];

        // Get images for each pet from pet_images table
        for (let pet of pets) {
            const petImages = await globalThis.DB.prepare(`
                SELECT url, alt_text, is_primary, display_order,
                       file_size, mime_type, width, height
                FROM pet_images 
                WHERE pet_id = ? 
                ORDER BY is_primary DESC, display_order ASC
            `).bind(pet.id).all();
            
            pet.images = petImages.results || [];
        }

        return new Response(JSON.stringify({ pets }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get admin pets error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading pets',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get Pet Detail for Admin
async function getAdminPetDetail(request, petId) {
    try {
        const pet = await globalThis.DB.prepare(`
            SELECT p.*, u.name as seller_name, u.email as seller_email
            FROM pets p 
            LEFT JOIN users u ON p.user_id = u.id 
            WHERE p.id = ? AND p.status != 'deleted'
        `).bind(petId).first();

        if (!pet) {
            return new Response(JSON.stringify({ 
                message: 'Pet not found' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Get images for the pet
        const petImages = await globalThis.DB.prepare(`
            SELECT url, alt_text, is_primary, display_order,
                   file_size, mime_type, width, height
            FROM pet_images 
            WHERE pet_id = ? 
            ORDER BY is_primary DESC, display_order ASC
        `).bind(pet.id).all();
        
        pet.images = petImages.results || [];

        return new Response(JSON.stringify(pet), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get admin pet detail error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading pet details',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Update Pet for Admin
async function updateAdminPet(request, petId) {
    try {
        const body = await request.json();
        const { name, type, breed, age, price, status, description } = body;

        // Check if pet exists
        const existingPet = await globalThis.DB.prepare(`
            SELECT id FROM pets WHERE id = ? AND status != 'deleted'
        `).bind(petId).first();

        if (!existingPet) {
            return new Response(JSON.stringify({ 
                message: 'Pet not found' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Update pet
        await globalThis.DB.prepare(`
            UPDATE pets SET 
                name = ?, 
                type = ?, 
                breed = ?, 
                age = ?, 
                price = ?, 
                status = ?, 
                description = ?, 
                updated_at = datetime('now')
            WHERE id = ?
        `).bind(
            name, type, breed, age, price, status, description, petId
        ).run();

        return new Response(JSON.stringify({
            success: true,
            message: 'Pet updated successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update admin pet error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error updating pet',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get all transactions for admin
async function getAdminTransactions(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '50');
        const status = url.searchParams.get('status');

        const offset = (page - 1) * limit;

        let query = `
            SELECT t.*, 
                   u1.name as buyer_name, u1.email as buyer_email,
                   u2.name as seller_name, u2.email as seller_email,
                   p.name as pet_name
            FROM transactions t
            LEFT JOIN users u1 ON t.buyer_id = u1.id
            LEFT JOIN users u2 ON t.seller_id = u2.id  
            LEFT JOIN pets p ON t.pet_id = p.id
            WHERE 1=1
        `;
        
        const params = [];
        
        if (status) {
            query += ' AND t.status = ?';
            params.push(status);
        }
        
        query += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const transactionsResult = await globalThis.DB.prepare(query).bind(...params).all();
        const transactions = transactionsResult.results || [];

        return new Response(JSON.stringify({ transactions }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get admin transactions error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading transactions',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Update user status (admin)
async function updateUserStatus(request, userId) {
    try {
        const requestBody = await request.json();
        const { is_active, is_verified, trust_score } = requestBody;

        const updateFields = [];
        const params = [];

        if (is_active !== undefined) {
            updateFields.push('is_active = ?');
            params.push(is_active ? 1 : 0);
        }

        if (is_verified !== undefined) {
            updateFields.push('is_verified = ?');
            params.push(is_verified ? 1 : 0);
        }

        if (trust_score !== undefined) {
            updateFields.push('trust_score = ?');
            params.push(trust_score);
        }

        if (updateFields.length === 0) {
            return new Response(JSON.stringify({ 
                message: 'No valid fields to update' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        updateFields.push('updated_at = datetime("now")');
        updateFields.push('version = version + 1');
        params.push(userId);

        const query = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ? AND is_deleted = 0`;
        
        const result = await globalThis.DB.prepare(query).bind(...params).run();

        if (!result.success || result.changes === 0) {
            return new Response(JSON.stringify({ 
                message: 'User not found or update failed' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response(JSON.stringify({
            message: 'User status updated successfully',
            userId
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update user status error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error updating user status',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Update pet status (admin)
async function updatePetStatus(request, petId) {
    try {
        const requestBody = await request.json();
        const { status, featured } = requestBody;

        const updateFields = [];
        const params = [];

        if (status) {
            updateFields.push('status = ?');
            params.push(status);
        }

        if (featured !== undefined) {
            updateFields.push('featured = ?');
            params.push(featured ? 1 : 0);
        }

        if (updateFields.length === 0) {
            return new Response(JSON.stringify({ 
                message: 'No valid fields to update' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        updateFields.push('updated_at = datetime("now")');
        updateFields.push('version = version + 1');
        params.push(petId);

        const query = `UPDATE pets SET ${updateFields.join(', ')} WHERE id = ? AND is_deleted = 0`;
        
        const result = await globalThis.DB.prepare(query).bind(...params).run();

        if (!result.success || result.changes === 0) {
            return new Response(JSON.stringify({ 
                message: 'Pet not found or update failed' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response(JSON.stringify({
            message: 'Pet status updated successfully',
            petId
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update pet status error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error updating pet status',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Basic support ticket functions (using conversations table temporarily)
async function getSupportTickets(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const status = url.searchParams.get('status');

        const offset = (page - 1) * limit;

        let query = `
            SELECT c.*, u.name as user_name, u.email as user_email
            FROM conversations c
            LEFT JOIN users u ON c.user1_id = u.id
            WHERE c.type = 'support'
        `;
        
        const params = [];
        
        if (status) {
            query += ' AND c.status = ?';
            params.push(status);
        }
        
        query += ' ORDER BY c.created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const ticketsResult = await globalThis.DB.prepare(query).bind(...params).all();
        const tickets = ticketsResult.results || [];

        return new Response(JSON.stringify({ tickets }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Get support tickets error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading tickets',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Create support ticket (using conversations table temporarily)
async function createSupportTicket(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const requestBody = await request.json();
        const { subject, description, priority = 'medium' } = requestBody;

        if (!subject || !description) {
            return new Response(JSON.stringify({ 
                message: 'Subject and description are required' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Create conversation as support ticket
        const result = await globalThis.DB.prepare(`
            INSERT INTO conversations (user1_id, type, status, subject, created_at)
            VALUES (?, 'support', 'open', ?, datetime('now'))
        `).bind(user.id, subject).run();

        if (!result.success) {
            throw new Error('Failed to create support ticket');
        }

        // Add initial message
        await globalThis.DB.prepare(`
            INSERT INTO messages (conversation_id, sender_id, content, created_at)
            VALUES (?, ?, ?, datetime('now'))
        `).bind(result.meta.last_row_id, user.id, description).run();

        return new Response(JSON.stringify({
            message: 'Support ticket created successfully',
            ticketId: result.meta.last_row_id
        }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Create support ticket error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error creating support ticket',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// ==============================================
// SYSTEM STATUS HANDLERS
// ==============================================

async function handleSystemStatus(request, path, method) {
    if (method !== 'GET') {
        return new Response(JSON.stringify({ 
            message: 'Method not allowed' 
        }), {
            status: 405,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    try {
        // Debug logging
        console.log('SystemStatus - globalThis.DB exists:', !!globalThis.DB);
        
        if (!globalThis.DB) {
            throw new Error('Database not available');
        }

        // Get essential system settings
        const settings = await globalThis.DB.prepare(`
            SELECT key, value, description 
            FROM system_settings 
            WHERE key IN ('maintenance_mode', 'registration_enabled', 'site_name', 'support_enabled', 'marketing_enabled')
        `).all();

        const systemStatus = {};
        settings.results.forEach(setting => {
            systemStatus[setting.key] = setting.value;
        });

        // Convert string values to appropriate types
        systemStatus.maintenance_mode = systemStatus.maintenance_mode === '1';
        systemStatus.registration_enabled = systemStatus.registration_enabled === '1';
        systemStatus.support_enabled = systemStatus.support_enabled === '1';
        systemStatus.marketing_enabled = systemStatus.marketing_enabled === '1';

        return new Response(JSON.stringify({
            success: true,
            data: systemStatus,
            timestamp: new Date().toISOString()
        }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('System status error:', error);
        console.error('Error stack:', error.stack);
        console.error('globalThis.DB at error time:', !!globalThis.DB);
        return new Response(JSON.stringify({ 
            success: false,
            message: 'Error retrieving system status',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// ==============================================
// PUBLIC SUPPORT API FUNCTIONS (NO AUTH REQUIRED)
// ==============================================

// Create support room (called from website)
async function createPublicSupportRoom(request) {
    try {
        const roomData = await request.json();
        
        // Validate required fields
        if (!roomData.room_id || !roomData.user_id || !roomData.user_name) {
            return new Response(JSON.stringify({ 
                message: 'Missing required fields: room_id, user_id, user_name' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        // Check if room already exists
        const existingRoom = await globalThis.DB.prepare(`
            SELECT id FROM support_rooms WHERE room_id = ?
        `).bind(roomData.room_id).first();
        
        if (existingRoom) {
            console.log('Room already exists:', roomData.room_id);
            return new Response(JSON.stringify({ 
                success: true,
                message: 'Room already exists',
                room_id: roomData.room_id
            }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        // Create new room
        const result = await globalThis.DB.prepare(`
            INSERT INTO support_rooms (
                room_id, user_id, user_name, user_email, 
                is_guest, is_active, created_at, last_activity
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
            roomData.room_id,
            roomData.user_id,
            roomData.user_name,
            roomData.user_email || null,
            roomData.is_guest || false,
            true,
            new Date().toISOString(),
            new Date().toISOString()
        ).run();
        
        console.log('✅ Public support room created:', roomData.room_id);
        
        return new Response(JSON.stringify({ 
            success: true,
            message: 'Support room created',
            room_id: roomData.room_id,
            id: result.meta.last_row_id
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
        
    } catch (error) {
        console.error('Error creating public support room:', error);
        return new Response(JSON.stringify({ 
            message: 'Failed to create support room',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Create support message (called from website)
async function createPublicSupportMessage(request) {
    try {
        const messageData = await request.json();
        
        // Validate required fields
        if (!messageData.room_id || !messageData.sender_id || !messageData.content) {
            return new Response(JSON.stringify({ 
                message: 'Missing required fields: room_id, sender_id, content' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        // Insert message into database
        const result = await globalThis.DB.prepare(`
            INSERT INTO support_messages (
                room_id, sender_id, sender_name, sender_type, 
                content, timestamp, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `).bind(
            messageData.room_id,
            messageData.sender_id,
            messageData.sender_name || 'User',
            messageData.sender_type || 'user',
            messageData.content,
            messageData.timestamp || new Date().toISOString(),
            new Date().toISOString()
        ).run();
        
        // Update room last activity
        await globalThis.DB.prepare(`
            UPDATE support_rooms 
            SET last_message = ?, last_activity = ?
            WHERE room_id = ?
        `).bind(
            messageData.content,
            new Date().toISOString(),
            messageData.room_id
        ).run();
        
        console.log('✅ Public support message created for room:', messageData.room_id);
        
        return new Response(JSON.stringify({ 
            success: true,
            message: 'Message sent',
            message_id: result.meta.last_row_id
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
        
    } catch (error) {
        console.error('Error creating public support message:', error);
        return new Response(JSON.stringify({ 
            message: 'Failed to send message',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Update support room activity (called from website)
async function updatePublicSupportRoom(request, roomId) {
    try {
        const updateData = await request.json();
        
        // Update room activity
        await globalThis.DB.prepare(`
            UPDATE support_rooms 
            SET last_message = ?, last_activity = ?
            WHERE room_id = ?
        `).bind(
            updateData.last_message || '',
            updateData.last_activity || new Date().toISOString(),
            roomId
        ).run();
        
        console.log('✅ Public support room updated:', roomId);
        
        return new Response(JSON.stringify({ 
            success: true,
            message: 'Room updated'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
        
    } catch (error) {
        console.error('Error updating public support room:', error);
        return new Response(JSON.stringify({ 
            message: 'Failed to update room',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// ==============================================
// SUPPORT PORTAL API FUNCTIONS (AUTHENTICATED)
// ==============================================

// Get support rooms (for support portal)
async function getSupportRooms(request) {
    try {
        const url = new URL(request.url);
        const active = url.searchParams.get('active');
        
        let query = `
            SELECT 
                room_id,
                user_id,
                user_name,
                user_email,
                is_guest,
                is_active,
                assigned_agent_id,
                last_message,
                last_activity,
                created_at
            FROM support_rooms
        `;
        
        const params = [];
        
        if (active === 'true') {
            query += ` WHERE is_active = 1`;
        }
        
        query += ` ORDER BY last_activity DESC LIMIT 100`;
        
        const rooms = await globalThis.DB.prepare(query).all();
        
        return new Response(JSON.stringify({ 
            success: true,
            rooms: rooms.results || []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
        
    } catch (error) {
        console.error('Error getting support rooms:', error);
        return new Response(JSON.stringify({ 
            message: 'Failed to get support rooms',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get support messages (for support portal)
async function getSupportMessages(request) {
    try {
        const url = new URL(request.url);
        const roomId = url.searchParams.get('room_id');
        const limit = url.searchParams.get('limit') || '50';
        
        if (!roomId) {
            return new Response(JSON.stringify({ 
                message: 'room_id parameter is required' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        const messages = await globalThis.DB.prepare(`
            SELECT 
                id,
                room_id,
                sender_id,
                sender_name,
                sender_type,
                content,
                message_type,
                timestamp,
                created_at
            FROM support_messages
            WHERE room_id = ?
            ORDER BY timestamp ASC
            LIMIT ?
        `).bind(roomId, parseInt(limit)).all();
        
        return new Response(JSON.stringify({ 
            success: true,
            messages: messages.results || []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
        
    } catch (error) {
        console.error('Error getting support messages:', error);
        return new Response(JSON.stringify({ 
            message: 'Failed to get support messages',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get recent support activities (for support portal)
async function getSupportRecentActivities(request) {
    try {
        const activities = await globalThis.DB.prepare(`
            SELECT 
                'message' as activity_type,
                room_id,
                sender_name as user_name,
                content as activity_description,
                timestamp as activity_time
            FROM support_messages
            WHERE created_at > datetime('now', '-24 hours')
            ORDER BY timestamp DESC
            LIMIT 50
        `).all();
        
        return new Response(JSON.stringify({ 
            success: true,
            activities: activities.results || []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
        
    } catch (error) {
        console.error('Error getting recent activities:', error);
        return new Response(JSON.stringify({ 
            message: 'Failed to get recent activities',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// ==============================================
// COMPREHENSIVE SUPPORT PORTAL API FUNCTIONS
// ==============================================

// Support Dashboard Statistics
async function getSupportDashboard(request) {
    try {
        // Today's date for filtering
        const today = new Date().toISOString().split('T')[0];
        
        // Get ticket statistics
        const ticketStats = await globalThis.DB.prepare(`
            SELECT 
                COUNT(*) as total_tickets,
                SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open_tickets,
                SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_tickets,
                SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved_tickets,
                SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed_tickets,
                SUM(CASE WHEN priority = 'urgent' THEN 1 ELSE 0 END) as urgent_tickets
            FROM conversations 
            WHERE type = 'support'
        `).first();

        // Get today's activity
        const todayActivity = await globalThis.DB.prepare(`
            SELECT 
                COUNT(*) as tickets_today,
                COUNT(DISTINCT user1_id) as users_helped_today
            FROM conversations 
            WHERE type = 'support' AND date(created_at) = ?
        `).bind(today).first();

        // Get chat statistics
        const chatStats = await globalThis.DB.prepare(`
            SELECT 
                COUNT(*) as total_conversations,
                SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_chats,
                COUNT(DISTINCT user1_id) as unique_users
            FROM conversations 
            WHERE type = 'chat'
        `).first();

        // Get active support agents
        const supportAgents = await globalThis.DB.prepare(`
            SELECT COUNT(*) as active_agents
            FROM users 
            WHERE role = 'support' AND is_active = 1
        `).first();

        // Get response time metrics (last 24 hours)
        const responseMetrics = await globalThis.DB.prepare(`
            SELECT 
                AVG(julianday(m.created_at) - julianday(c.created_at)) * 24 * 60 as avg_response_time_minutes
            FROM conversations c
            LEFT JOIN messages m ON (
                (c.user1_id = m.sender_id AND c.user2_id = m.receiver_id) OR
                (c.user1_id = m.receiver_id AND c.user2_id = m.sender_id)
            )
            JOIN users u ON m.sender_id = u.id
            WHERE c.type = 'support' 
            AND u.role = 'support'
            AND datetime(c.created_at) >= datetime('now', '-24 hours')
            AND m.id = (
                SELECT MIN(m2.id) 
                FROM messages m2 
                JOIN users u2 ON m2.sender_id = u2.id
                WHERE (
                    (c.user1_id = m2.sender_id AND c.user2_id = m2.receiver_id) OR
                    (c.user1_id = m2.receiver_id AND c.user2_id = m2.sender_id)
                ) AND u2.role = 'support'
            )
        `).first();

        // Get user satisfaction ratings
        const satisfactionRating = await globalThis.DB.prepare(`
            SELECT AVG(rating) as avg_rating
            FROM conversation_ratings cr
            JOIN conversations c ON cr.conversation_id = c.id
            WHERE c.type = 'support' 
            AND datetime(cr.created_at) >= datetime('now', '-30 days')
        `).first();

        return new Response(JSON.stringify({
            ticketStats,
            todayActivity,
            chatStats,
            supportAgents,
            metrics: {
                avgResponseTime: responseMetrics?.avg_response_time_minutes || 0,
                satisfactionRating: satisfactionRating?.avg_rating || 0
            },
            timestamp: new Date().toISOString()
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Support dashboard error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading support dashboard',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get Support Chats - NEW FUNCTION
async function getSupportChats(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const status = url.searchParams.get('status') || 'all';
        
        const offset = (page - 1) * limit;

        // Query conversations table for traditional support conversations
        let conversationsQuery = `
            SELECT 
                c.id, c.uuid, c.user1_id, c.user2_id, c.status, c.type,
                c.created_at, c.updated_at, c.last_message_at,
                u1.name as user1_name, u1.email as user1_email, u1.avatar_url as user1_avatar,
                u2.name as user2_name, u2.email as user2_email, u2.avatar_url as user2_avatar,
                COUNT(m.id) as message_count,
                MAX(m.created_at) as last_message_time,
                (
                    SELECT COUNT(*) 
                    FROM messages m2 
                    WHERE (
                        (c.user1_id = m2.sender_id AND c.user2_id = m2.receiver_id) OR
                        (c.user1_id = m2.receiver_id AND c.user2_id = m2.sender_id)
                    )
                    AND m2.is_read = 0
                    AND m2.sender_id != u1.id
                ) as unread_count,
                'conversation' as source_type
            FROM conversations c
            LEFT JOIN users u1 ON c.user1_id = u1.id
            LEFT JOIN users u2 ON c.user2_id = u2.id
            LEFT JOIN messages m ON (
                (c.user1_id = m.sender_id AND c.user2_id = m.receiver_id) OR
                (c.user1_id = m.receiver_id AND c.user2_id = m.sender_id)
            )
            WHERE c.type = 'support'
        `;

        // Query WebSocket chat messages for real-time chat sessions
        let webSocketChatsQuery = `
            SELECT DISTINCT
                NULL as id,
                'ws-' || cm.room_id as uuid,
                u.id as user1_id,
                NULL as user2_id,
                'active' as status,
                'support' as type,
                MIN(cm.created_at) as created_at,
                MAX(cm.updated_at) as updated_at,
                MAX(cm.created_at) as last_message_at,
                u.name as user1_name,
                u.email as user1_email,
                u.avatar_url as user1_avatar,
                'Support Agent' as user2_name,
                'support@hipet.com' as user2_email,
                NULL as user2_avatar,
                COUNT(cm.id) as message_count,
                MAX(cm.created_at) as last_message_time,
                (
                    SELECT COUNT(*) 
                    FROM chat_messages cm2 
                    WHERE cm2.room_id = cm.room_id 
                    AND cm2.sender_type = 'user'
                ) as unread_count,
                'websocket_chat' as source_type
            FROM chat_messages cm
            LEFT JOIN users u ON u.id = CAST(SUBSTR(cm.room_id, 14) AS INTEGER)
            WHERE cm.room_id LIKE 'support-user-%'
            AND cm.created_at > datetime('now', '-7 days')
            GROUP BY cm.room_id, u.id, u.name, u.email, u.avatar_url
        `;

        const params = []; // Parameters for query

        // Apply status filter to both queries
        if (status === 'active') {
            conversationsQuery += ' AND c.status = "active"';
            // WebSocket chats are considered active if they have recent activity
        } else if (status === 'waiting') {
            conversationsQuery += ' AND c.status = "waiting"';
            // Add filter for WebSocket chats with no support responses
            webSocketChatsQuery += ` 
                AND NOT EXISTS (
                    SELECT 1 FROM chat_messages cm3 
                    WHERE cm3.room_id = cm.room_id 
                    AND cm3.sender_type IN ('support', 'admin')
                )
            `;
        } else if (status === 'closed') {
            conversationsQuery += ' AND c.status = "closed"';
            // Exclude WebSocket chats from closed status (they auto-cleanup)
            webSocketChatsQuery = 'SELECT NULL as id WHERE 1=0'; // Empty result
        }

        // Complete the conversations query
        conversationsQuery += `
            GROUP BY c.id, c.uuid, c.user1_id, c.user2_id, c.status, c.type,
                     c.created_at, c.updated_at, c.last_message_at,
                     u1.name, u1.email, u1.avatar_url,
                     u2.name, u2.email, u2.avatar_url
        `;

        // Union both queries and order by last activity
        const combinedQuery = `
            SELECT * FROM (
                ${conversationsQuery}
                UNION ALL
                ${webSocketChatsQuery}
            ) combined_results
            WHERE id IS NOT NULL OR uuid IS NOT NULL
            ORDER BY last_message_at DESC
            LIMIT ? OFFSET ?
        `;

        params.push(limit, offset);

        const conversations = await globalThis.DB.prepare(combinedQuery).bind(...params).all();

        // Get total count from both sources
        let countQuery = `
            SELECT 
                (SELECT COUNT(*) FROM conversations c WHERE c.type = 'support') +
                (SELECT COUNT(DISTINCT room_id) FROM chat_messages cm WHERE cm.room_id LIKE 'support-user-%' AND cm.created_at > datetime('now', '-7 days')) as total
        `;

        if (status === 'active') {
            countQuery = `
                SELECT 
                    (SELECT COUNT(*) FROM conversations c WHERE c.type = 'support' AND c.status = 'active') +
                    (SELECT COUNT(DISTINCT room_id) FROM chat_messages cm WHERE cm.room_id LIKE 'support-user-%' AND cm.created_at > datetime('now', '-7 days')) as total
            `;
        } else if (status === 'waiting') {
            countQuery = `
                SELECT 
                    (SELECT COUNT(*) FROM conversations c WHERE c.type = 'support' AND c.status = 'waiting') +
                    (SELECT COUNT(DISTINCT cm.room_id) FROM chat_messages cm 
                     WHERE cm.room_id LIKE 'support-user-%' 
                     AND cm.created_at > datetime('now', '-7 days')
                     AND NOT EXISTS (
                         SELECT 1 FROM chat_messages cm2 
                         WHERE cm2.room_id = cm.room_id 
                         AND cm2.sender_type IN ('support', 'admin')
                     )) as total
            `;
        } else if (status === 'closed') {
            countQuery = `
                SELECT 
                    (SELECT COUNT(*) FROM conversations c WHERE c.type = 'support' AND c.status = 'closed') as total
            `;
        }

        const totalCount = await globalThis.DB.prepare(countQuery).first();

        // Format the conversations data
        const formattedChats = conversations.results.map(chat => ({
            id: chat.id || `ws-${chat.uuid}`,
            uuid: chat.uuid || `ws-room-${chat.user1_id}`,
            customer: {
                id: chat.user1_id,
                name: chat.user1_name,
                email: chat.user1_email,
                avatar: chat.user1_avatar
            },
            support_agent: {
                id: chat.user2_id,
                name: chat.user2_name,
                email: chat.user2_email,
                avatar: chat.user2_avatar
            },
            status: chat.status,
            message_count: chat.message_count || 0,
            unread_count: chat.unread_count || 0,
            last_message_time: chat.last_message_time,
            created_at: chat.created_at,
            updated_at: chat.updated_at,
            source_type: chat.source_type, // 'conversation' or 'websocket_chat'
            room_id: chat.source_type === 'websocket_chat' ? `support-user-${chat.user1_id}` : null
        }));

        return new Response(JSON.stringify({
            chats: formattedChats,
            pagination: {
                page,
                limit,
                total: totalCount.total || 0,
                totalPages: Math.ceil((totalCount.total || 0) / limit)
            },
            timestamp: new Date().toISOString()
        }), {
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Support chats error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading support chats',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get Support Users
async function getSupportUsers(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const search = url.searchParams.get('search');
        const status = url.searchParams.get('status');
        
        const offset = (page - 1) * limit;

        let query = `
            SELECT 
                u.id, u.uuid, u.name, u.email, u.phone, u.role, 
                u.is_active, u.is_verified, u.is_banned, u.trust_score,
                u.total_sales, u.total_purchases, u.created_at, u.avatar_url,
                u.last_login_at, u.subscription_type
            FROM users u
            WHERE u.is_active = 1
        `;
        
        const params = [];
        
        if (search) {
            query += ' AND (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)';
            const searchPattern = `%${search}%`;
            params.push(searchPattern, searchPattern, searchPattern);
        }
        
        if (status === 'active') {
            query += ' AND u.is_active = 1 AND u.is_banned = 0';
        } else if (status === 'blocked') {
            query += ' AND u.is_banned = 1';
        } else if (status === 'suspended') {
            query += ' AND u.is_active = 0';
        }
        
        query += ' ORDER BY u.created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const users = await globalThis.DB.prepare(query).bind(...params).all();

        // Get total count for pagination
        let countQuery = 'SELECT COUNT(*) as total FROM users u WHERE u.is_active = 1';
        const countParams = [];
        
        if (search) {
            countQuery += ' AND (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)';
            const searchPattern = `%${search}%`;
            countParams.push(searchPattern, searchPattern, searchPattern);
        }
        
        if (status === 'active') {
            countQuery += ' AND u.is_active = 1 AND u.is_banned = 0';
        } else if (status === 'blocked') {
            countQuery += ' AND u.is_banned = 1';
        } else if (status === 'suspended') {
            countQuery += ' AND u.is_active = 0';
        }

        const countResult = await globalThis.DB.prepare(countQuery).bind(...countParams).first();
        const total = countResult.total;

        return new Response(JSON.stringify({
            users: users.results || [],
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Support users error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading users',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get User Detail for Support
async function getSupportUserDetail(request, userId) {
    try {
        // Get user basic info
        const user = await globalThis.DB.prepare(`
            SELECT 
                u.*, 
                COUNT(DISTINCT p.id) as pet_count,
                COUNT(DISTINCT t.id) as transaction_count,
                AVG(pr.rating) as avg_rating
            FROM users u
            LEFT JOIN pets p ON u.id = p.user_id AND p.status != 'deleted'
            LEFT JOIN transactions t ON (u.id = t.buyer_id OR u.id = t.seller_id)
            LEFT JOIN reviews pr ON u.id = pr.reviewee_id
            WHERE u.id = ? AND u.is_active = 1
            GROUP BY u.id
        `).bind(userId).first();

        if (!user) {
            return new Response(JSON.stringify({ message: 'User not found' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Get user's recent activity
        const recentActivity = await globalThis.DB.prepare(`
            SELECT 'pet' as type, 'created' as action, name as details, created_at
            FROM pets 
            WHERE owner_id = ? AND is_deleted = 0
            UNION ALL
            SELECT 'transaction' as type, status as action, 
                   'Transaction #' || id as details, created_at
            FROM transactions 
            WHERE buyer_id = ? OR seller_id = ?
            ORDER BY created_at DESC
            LIMIT 10
        `).bind(userId, userId, userId).all();

        // Get support tickets from this user
        const supportTickets = await globalThis.DB.prepare(`
            SELECT id, subject, status, created_at, updated_at
            FROM conversations
            WHERE user1_id = ? AND type = 'support'
            ORDER BY created_at DESC
            LIMIT 5
        `).bind(userId).all();

        return new Response(JSON.stringify({
            user,
            recentActivity: recentActivity.results || [],
            supportTickets: supportTickets.results || []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Support user detail error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading user details',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get Support Ticket Detail
async function getSupportTicketDetail(request, ticketId) {
    try {
        // Get ticket info
        const ticket = await globalThis.DB.prepare(`
            SELECT 
                c.*,
                u.name as user_name, 
                u.email as user_email,
                u.avatar_url as user_avatar
            FROM conversations c
            LEFT JOIN users u ON c.user1_id = u.id
            WHERE c.id = ? AND c.type = 'support'
        `).bind(ticketId).first();

        if (!ticket) {
            return new Response(JSON.stringify({ message: 'Ticket not found' }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Get messages
        const messages = await globalThis.DB.prepare(`
            SELECT 
                m.*,
                u.name as sender_name,
                u.role as sender_role,
                u.avatar_url as sender_avatar
            FROM messages m
            LEFT JOIN users u ON m.sender_id = u.id
            WHERE m.conversation_id = ?
            ORDER BY m.created_at ASC
        `).bind(ticketId).all();

        return new Response(JSON.stringify({
            ticket,
            messages: messages.results || []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Support ticket detail error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading ticket details',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Update Support Ticket
async function updateSupportTicket(request, ticketId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user || !['admin', 'support'].includes(user.role)) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const { status, priority, subject, assigneeId, notes } = await request.json();

        // Update ticket
        const updateData = [];
        const updateFields = [];
        
        if (status) {
            updateFields.push('status = ?');
            updateData.push(status);
        }
        if (priority) {
            updateFields.push('priority = ?');
            updateData.push(priority);
        }
        if (subject) {
            updateFields.push('subject = ?');
            updateData.push(subject);
        }
        if (assigneeId) {
            updateFields.push('assigned_to = ?');
            updateData.push(assigneeId);
        }
        
        updateFields.push('updated_at = datetime("now")');
        updateData.push(ticketId);

        const result = await globalThis.DB.prepare(`
            UPDATE conversations 
            SET ${updateFields.join(', ')}
            WHERE id = ? AND type = 'support'
        `).bind(...updateData).run();

        // Add system message if status changed
        if (status && result.changes > 0) {
            await globalThis.DB.prepare(`
                INSERT INTO messages (conversation_id, sender_id, content, message_type, created_at)
                VALUES (?, ?, ?, 'system', datetime('now'))
            `).bind(ticketId, user.id, `Ticket status changed to: ${status}`).run();
        }

        // Add notes as internal message
        if (notes) {
            await globalThis.DB.prepare(`
                INSERT INTO messages (conversation_id, sender_id, content, message_type, created_at)
                VALUES (?, ?, ?, 'internal', datetime('now'))
            `).bind(ticketId, user.id, notes).run();
        }

        return new Response(JSON.stringify({
            message: 'Ticket updated successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update support ticket error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error updating ticket',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Handle User Actions (ban, verify, etc.)
async function handleUserAction(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user || !['admin', 'support'].includes(user.role)) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const { userId, action, reason, duration } = await request.json();

        if (!userId || !action) {
            return new Response(JSON.stringify({ 
                message: 'User ID and action are required' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        let result;
        switch (action) {
            case 'ban':
                const banExpiry = duration ? new Date(Date.now() + duration * 24 * 60 * 60 * 1000).toISOString() : null;
                result = await globalThis.DB.prepare(`
                    UPDATE users 
                    SET is_banned = 1, ban_reason = ?, ban_expires_at = ?, updated_at = datetime('now')
                    WHERE id = ?
                `).bind(reason || 'Banned by support', banExpiry, userId).run();
                break;
                
            case 'unban':
                result = await globalThis.DB.prepare(`
                    UPDATE users 
                    SET is_banned = 0, ban_reason = NULL, ban_expires_at = NULL, updated_at = datetime('now')
                    WHERE id = ?
                `).bind(userId).run();
                break;
                
            case 'verify':
                result = await globalThis.DB.prepare(`
                    UPDATE users 
                    SET is_verified = 1, updated_at = datetime('now')
                    WHERE id = ?
                `).bind(userId).run();
                break;
                
            case 'suspend':
                result = await globalThis.DB.prepare(`
                    UPDATE users 
                    SET is_active = 0, updated_at = datetime('now')
                    WHERE id = ?
                `).bind(userId).run();
                break;
                
            case 'activate':
                result = await globalThis.DB.prepare(`
                    UPDATE users 
                    SET is_active = 1, updated_at = datetime('now')
                    WHERE id = ?
                `).bind(userId).run();
                break;
                
            default:
                return new Response(JSON.stringify({ 
                    message: 'Invalid action' 
                }), {
                    status: 400,
                    headers: { 'Content-Type': 'application/json' }
                });
        }

        // Log the action
        await globalThis.DB.prepare(`
            INSERT INTO admin_actions (admin_id, target_user_id, action, reason, created_at)
            VALUES (?, ?, ?, ?, datetime('now'))
        `).bind(user.id, userId, action, reason || '').run();

        return new Response(JSON.stringify({
            message: `User ${action} successful`,
            changes: result.changes
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('User action error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error performing user action',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Update Support Status
async function updateSupportStatus(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user || user.role !== 'support') {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const { status } = await request.json();

        if (!['online', 'busy', 'away', 'offline'].includes(status)) {
            return new Response(JSON.stringify({ message: 'Invalid status' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Update user's support status
        await globalThis.DB.prepare(`
            UPDATE users 
            SET support_status = ?, last_activity_at = datetime('now')
            WHERE id = ?
        `).bind(status, user.id).run();

        return new Response(JSON.stringify({
            message: 'Status updated successfully',
            status
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update support status error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error updating status',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Public Knowledge Base Function (no authentication required)
async function getPublicKnowledgeBase(request) {
    try {
        const url = new URL(request.url);
        const category = url.searchParams.get('category');
        const search = url.searchParams.get('search');

        let query = `
            SELECT id, title, category, content, tags, views, created_at, updated_at
            FROM knowledge_base
            WHERE is_active = 1
        `;
        const params = [];

        if (category) {
            query += ' AND category = ?';
            params.push(category);
        }

        if (search) {
            query += ' AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)';
            const searchPattern = `%${search}%`;
            params.push(searchPattern, searchPattern, searchPattern);
        }

        query += ' ORDER BY views DESC, updated_at DESC LIMIT 50';

        const articles = await globalThis.DB.prepare(query).bind(...params).all();

        return new Response(JSON.stringify({
            success: true,
            articles: articles.results || [],
            total: articles.results?.length || 0
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Public knowledge base error:', error);
        return new Response(JSON.stringify({ 
            success: false,
            message: 'Error loading knowledge base',
            error: error.message,
            articles: []
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Knowledge Base Functions
async function getSupportKnowledgeBase(request) {
    try {
        const url = new URL(request.url);
        const category = url.searchParams.get('category');
        const search = url.searchParams.get('search');

        let query = `
            SELECT id, title, category, content, tags, views, created_at, updated_at
            FROM knowledge_base
            WHERE is_active = 1
        `;
        const params = [];

        if (category) {
            query += ' AND category = ?';
            params.push(category);
        }

        if (search) {
            query += ' AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)';
            const searchPattern = `%${search}%`;
            params.push(searchPattern, searchPattern, searchPattern);
        }

        query += ' ORDER BY views DESC, updated_at DESC';

        const articles = await globalThis.DB.prepare(query).bind(...params).all();

        return new Response(JSON.stringify({
            articles: articles.results || []
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Knowledge base error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading knowledge base',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function createKnowledgeArticle(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user || !['admin', 'support'].includes(user.role)) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const { title, category, content, tags } = await request.json();

        if (!title || !category || !content) {
            return new Response(JSON.stringify({ 
                message: 'Title, category, and content are required' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const result = await globalThis.DB.prepare(`
            INSERT INTO knowledge_base (title, category, content, tags, author_id, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `).bind(title, category, content, tags || '', user.id).run();

        return new Response(JSON.stringify({
            message: 'Knowledge article created successfully',
            articleId: result.meta.last_row_id
        }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Create knowledge article error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error creating article',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Update Knowledge Article
async function updateKnowledgeArticle(request, articleId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user || !['admin', 'support'].includes(user.role)) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const { title, category, content, tags, is_active, is_featured } = await request.json();

        // Build update query dynamically
        const updateFields = [];
        const updateData = [];

        if (title !== undefined) {
            updateFields.push('title = ?');
            updateData.push(title);
        }
        if (category !== undefined) {
            updateFields.push('category = ?');
            updateData.push(category);
        }
        if (content !== undefined) {
            updateFields.push('content = ?');
            updateData.push(content);
        }
        if (tags !== undefined) {
            updateFields.push('tags = ?');
            updateData.push(tags);
        }
        if (is_active !== undefined) {
            updateFields.push('is_active = ?');
            updateData.push(is_active ? 1 : 0);
        }
        if (is_featured !== undefined) {
            updateFields.push('is_featured = ?');
            updateData.push(is_featured ? 1 : 0);
        }

        if (updateFields.length === 0) {
            return new Response(JSON.stringify({ 
                message: 'No fields to update' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        updateFields.push('updated_at = datetime("now")');
        updateData.push(articleId);

        const result = await globalThis.DB.prepare(`
            UPDATE knowledge_base 
            SET ${updateFields.join(', ')}
            WHERE id = ?
        `).bind(...updateData).run();

        if (result.changes === 0) {
            return new Response(JSON.stringify({ 
                message: 'Article not found' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        return new Response(JSON.stringify({
            message: 'Knowledge article updated successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Update knowledge article error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error updating article',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Delete Knowledge Article
async function deleteKnowledgeArticle(request, articleId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user || !['admin', 'support'].includes(user.role)) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Check if article exists
        const article = await globalThis.DB.prepare(`
            SELECT id FROM knowledge_base WHERE id = ?
        `).bind(articleId).first();

        if (!article) {
            return new Response(JSON.stringify({ 
                message: 'Article not found' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Soft delete: set is_active = 0 instead of actual deletion
        const result = await globalThis.DB.prepare(`
            UPDATE knowledge_base 
            SET is_active = 0, updated_at = datetime('now')
            WHERE id = ?
        `).bind(articleId).run();

        return new Response(JSON.stringify({
            message: 'Knowledge article deleted successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Delete knowledge article error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error deleting article',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Delete Support Ticket
async function deleteSupportTicket(request, ticketId) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user || !['admin', 'support'].includes(user.role)) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Check if ticket exists
        const ticket = await globalThis.DB.prepare(`
            SELECT id, status FROM conversations 
            WHERE id = ? AND type = 'support'
        `).bind(ticketId).first();

        if (!ticket) {
            return new Response(JSON.stringify({ 
                message: 'Support ticket not found' 
            }), {
                status: 404,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Check if ticket can be deleted (only closed or resolved tickets)
        if (!['closed', 'resolved'].includes(ticket.status)) {
            return new Response(JSON.stringify({ 
                message: 'Can only delete closed or resolved tickets' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Soft delete: update status to 'deleted'
        const result = await globalThis.DB.prepare(`
            UPDATE conversations 
            SET status = 'deleted', updated_at = datetime('now')
            WHERE id = ? AND type = 'support'
        `).bind(ticketId).run();

        // Log the deletion action
        await globalThis.DB.prepare(`
            INSERT INTO admin_actions (admin_id, target_conversation_id, action, reason, created_at)
            VALUES (?, ?, 'delete_ticket', 'Ticket deleted by admin', datetime('now'))
        `).bind(user.id, ticketId).run();

        return new Response(JSON.stringify({
            message: 'Support ticket deleted successfully'
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Delete support ticket error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error deleting ticket',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// System Health Monitoring
async function getSystemHealth(request) {
    try {
        // Database health check
        const dbHealth = await globalThis.DB.prepare('SELECT 1 as healthy').first();
        
        // Get system metrics
        const userCount = await globalThis.DB.prepare('SELECT COUNT(*) as count FROM users WHERE is_deleted = 0').first();
        const petCount = await globalThis.DB.prepare('SELECT COUNT(*) as count FROM pets WHERE is_deleted = 0').first();
        const activeTickets = await globalThis.DB.prepare('SELECT COUNT(*) as count FROM conversations WHERE type = "support" AND status IN ("open", "in_progress")').first();
        
        // Recent error logs (if any)
        const recentErrors = await globalThis.DB.prepare(`
            SELECT level, message, created_at
            FROM system_logs
            WHERE level = 'error' AND datetime(created_at) >= datetime('now', '-1 hour')
            ORDER BY created_at DESC
            LIMIT 10
        `).all();

        // Performance metrics
        const avgResponseTime = await globalThis.DB.prepare(`
            SELECT AVG(julianday(updated_at) - julianday(created_at)) * 24 * 60 as avg_minutes
            FROM conversations
            WHERE type = 'support' AND datetime(created_at) >= datetime('now', '-24 hours')
        `).first();

        return new Response(JSON.stringify({
            status: 'healthy',
            database: { healthy: !!dbHealth },
            metrics: {
                totalUsers: userCount?.count || 0,
                totalPets: petCount?.count || 0,
                activeTickets: activeTickets?.count || 0,
                avgResponseTime: avgResponseTime?.avg_minutes || 0
            },
            recentErrors: recentErrors.results || [],
            timestamp: new Date().toISOString()
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('System health error:', error);
        return new Response(JSON.stringify({ 
            status: 'unhealthy',
            error: error.message,
            timestamp: new Date().toISOString()
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// ==============================================
// SUPPORT REPORTS AND ANALYTICS FUNCTIONS
// ==============================================

// Get Support Reports and Analytics
async function getSupportReports(request) {
    try {
        const url = new URL(request.url);
        const period = url.searchParams.get('period') || '7'; // Default 7 days
        const startDate = url.searchParams.get('start_date');
        const endDate = url.searchParams.get('end_date');

        let dateFilter;
        if (startDate && endDate) {
            dateFilter = `datetime(created_at) BETWEEN datetime('${startDate}') AND datetime('${endDate}')`;
        } else {
            dateFilter = `datetime(created_at) >= datetime('now', '-${period} days')`;
        }

        // Ticket statistics
        const ticketStats = await globalThis.DB.prepare(`
            SELECT 
                COUNT(*) as total_tickets,
                COUNT(CASE WHEN status = 'resolved' THEN 1 END) as resolved_tickets,
                COUNT(CASE WHEN status = 'open' THEN 1 END) as open_tickets,
                COUNT(CASE WHEN priority = 'high' THEN 1 END) as high_priority,
                AVG(CASE WHEN status = 'resolved' THEN 
                    (julianday(updated_at) - julianday(created_at)) * 24 
                END) as avg_resolution_hours
            FROM conversations 
            WHERE type = 'support' AND ${dateFilter}
        `).first();

        // User satisfaction ratings
        const satisfactionStats = await globalThis.DB.prepare(`
            SELECT 
                AVG(rating) as avg_rating,
                COUNT(*) as total_ratings,
                COUNT(CASE WHEN rating >= 4 THEN 1 END) as positive_ratings
            FROM conversation_ratings 
            WHERE ${dateFilter}
        `).first();

        // Top issues/categories
        const topIssues = await globalThis.DB.prepare(`
            SELECT 
                category,
                COUNT(*) as frequency,
                AVG(CASE WHEN status = 'resolved' THEN 
                    (julianday(updated_at) - julianday(created_at)) * 24 
                END) as avg_resolution_hours
            FROM conversations 
            WHERE type = 'support' AND ${dateFilter}
            GROUP BY category
            ORDER BY frequency DESC
            LIMIT 10
        `).all();

        // Daily ticket trends
        const dailyTrends = await globalThis.DB.prepare(`
            SELECT 
                date(created_at) as date,
                COUNT(*) as tickets_created,
                COUNT(CASE WHEN status = 'resolved' THEN 1 END) as tickets_resolved
            FROM conversations 
            WHERE type = 'support' AND ${dateFilter}
            GROUP BY date(created_at)
            ORDER BY date
        `).all();

        // Agent performance
        const agentPerformance = await globalThis.DB.prepare(`
            SELECT 
                u.name as agent_name,
                u.id as agent_id,
                COUNT(c.id) as tickets_handled,
                AVG(cr.rating) as avg_rating,
                AVG(CASE WHEN c.status = 'resolved' THEN 
                    (julianday(c.updated_at) - julianday(c.created_at)) * 24 
                END) as avg_resolution_hours
            FROM users u
            LEFT JOIN conversations c ON c.assigned_to = u.id
            LEFT JOIN conversation_ratings cr ON cr.conversation_id = c.id
            WHERE u.role IN ('admin', 'support') AND c.type = 'support' AND ${dateFilter}
            GROUP BY u.id, u.name
            ORDER BY tickets_handled DESC
        `).all();

        // Recent feedback
        const recentFeedback = await globalThis.DB.prepare(`
            SELECT 
                cr.rating,
                cr.comment,
                cr.created_at,
                u.name as user_name
            FROM conversation_ratings cr
            JOIN conversations c ON c.id = cr.conversation_id
            JOIN users u ON u.id = c.user_id
            WHERE ${dateFilter}
            ORDER BY cr.created_at DESC
            LIMIT 10
        `).all();

        return new Response(JSON.stringify({
            ticketStats: {
                totalTickets: ticketStats.total_tickets || 0,
                resolvedTickets: ticketStats.resolved_tickets || 0,
                openTickets: ticketStats.open_tickets || 0,
                highPriorityTickets: ticketStats.high_priority || 0,
                avgResolutionTime: ticketStats.avg_resolution_hours || 0,
                resolutionRate: ticketStats.total_tickets > 0 ? 
                    ((ticketStats.resolved_tickets / ticketStats.total_tickets) * 100) : 0
            },
            satisfactionStats: {
                avgRating: satisfactionStats.avg_rating || 0,
                totalRatings: satisfactionStats.total_ratings || 0,
                positiveRatings: satisfactionStats.positive_ratings || 0,
                satisfactionScore: satisfactionStats.total_ratings > 0 ? 
                    ((satisfactionStats.positive_ratings / satisfactionStats.total_ratings) * 100) : 0
            },
            topIssues: topIssues.results || [],
            dailyTrends: dailyTrends.results || [],
            agentPerformance: agentPerformance.results || [],
            recentFeedback: recentFeedback.results || [],
            period: period,
            startDate: startDate,
            endDate: endDate
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Support reports error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading reports',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get Support Statistics for dashboard
async function getSupportStats(request) {
    try {
        const url = new URL(request.url);
        const period = url.searchParams.get('period') || 'today';

        let dateFilter;
        switch (period) {
            case 'today':
                dateFilter = `date(created_at) = date('now')`;
                break;
            case 'week':
                dateFilter = `datetime(created_at) >= datetime('now', '-7 days')`;
                break;
            case 'month':
                dateFilter = `datetime(created_at) >= datetime('now', '-30 days')`;
                break;
            default:
                dateFilter = `date(created_at) = date('now')`;
        }

        // Real-time stats
        const stats = await globalThis.DB.prepare(`
            SELECT 
                COUNT(*) as total_conversations,
                COUNT(CASE WHEN status = 'open' THEN 1 END) as open_conversations,
                COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as active_conversations,
                COUNT(CASE WHEN status = 'resolved' THEN 1 END) as resolved_conversations,
                COUNT(CASE WHEN priority = 'high' THEN 1 END) as urgent_conversations
            FROM conversations 
            WHERE type = 'support' AND ${dateFilter}
        `).first();

        // Active support agents
        const activeAgents = await globalThis.DB.prepare(`
            SELECT COUNT(*) as count
            FROM users 
            WHERE role IN ('admin', 'support') 
            AND is_deleted = 0 
            AND last_activity_at >= datetime('now', '-1 hour')
        `).first();

        // Response time metrics
        const responseMetrics = await globalThis.DB.prepare(`
            SELECT 
                AVG(CASE WHEN first_response_at IS NOT NULL THEN 
                    (julianday(first_response_at) - julianday(created_at)) * 24 * 60 
                END) as avg_first_response_minutes,
                AVG(CASE WHEN status = 'resolved' THEN 
                    (julianday(updated_at) - julianday(created_at)) * 24 * 60 
                END) as avg_resolution_minutes
            FROM conversations 
            WHERE type = 'support' AND ${dateFilter}
        `).first();

        // Customer satisfaction
        const satisfaction = await globalThis.DB.prepare(`
            SELECT 
                AVG(rating) as avg_rating,
                COUNT(*) as total_ratings
            FROM conversation_ratings 
            WHERE ${dateFilter}
        `).first();

        return new Response(JSON.stringify({
            totalConversations: stats.total_conversations || 0,
            openConversations: stats.open_conversations || 0,
            activeConversations: stats.active_conversations || 0,
            resolvedConversations: stats.resolved_conversations || 0,
            urgentConversations: stats.urgent_conversations || 0,
            activeAgents: activeAgents.count || 0,
            avgFirstResponseTime: responseMetrics.avg_first_response_minutes || 0,
            avgResolutionTime: responseMetrics.avg_resolution_minutes || 0,
            satisfactionRating: satisfaction.avg_rating || 0,
            totalRatings: satisfaction.total_ratings || 0,
            period: period
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Support stats error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading statistics',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// ==============================================
// CONTENT MODERATION FUNCTIONS
// ==============================================

// Get Moderation Queue Overview
async function getModerationQueue(request) {
    try {
        // Get pending pets for moderation
        const pendingPets = await globalThis.DB.prepare(`
            SELECT COUNT(*) as count
            FROM pets 
            WHERE status = 'pending_approval' AND is_deleted = 0
        `).first();

        // Get pending reviews for moderation
        const pendingReviews = await globalThis.DB.prepare(`
            SELECT COUNT(*) as count
            FROM pet_reviews 
            WHERE is_approved = 0 AND is_deleted = 0
        `).first();

        // Get reported content
        const reportedContent = await globalThis.DB.prepare(`
            SELECT COUNT(*) as count
            FROM reports 
            WHERE status = 'pending' AND is_deleted = 0
        `).first();

        // Get flagged users
        const flaggedUsers = await globalThis.DB.prepare(`
            SELECT COUNT(*) as count
            FROM users 
            WHERE trust_score < 30 AND is_active = 1 AND is_banned = 0
        `).first();

        return new Response(JSON.stringify({
            moderationQueue: {
                pendingPets: pendingPets?.count || 0,
                pendingReviews: pendingReviews?.count || 0,
                reportedContent: reportedContent?.count || 0,
                flaggedUsers: flaggedUsers?.count || 0
            },
            timestamp: new Date().toISOString()
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Moderation queue error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading moderation queue',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get Pets for Moderation
async function getModerationPets(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const status = url.searchParams.get('status') || 'pending_approval';
        
        const offset = (page - 1) * limit;

        const pets = await globalThis.DB.prepare(`
            SELECT 
                p.*,
                u.name as owner_name,
                u.email as owner_email,
                u.trust_score as owner_trust_score
            FROM pets p
            JOIN users u ON p.user_id = u.id
            WHERE p.status = ?
            ORDER BY p.created_at ASC
            LIMIT ? OFFSET ?
        `).bind(status, limit, offset).all();

        const totalResult = await globalThis.DB.prepare(`
            SELECT COUNT(*) as total
            FROM pets 
            WHERE status = ?
        `).bind(status).first();

        return new Response(JSON.stringify({
            pets: pets.results || [],
            pagination: {
                page,
                limit,
                total: totalResult?.total || 0,
                totalPages: Math.ceil((totalResult?.total || 0) / limit)
            }
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Moderation pets error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading pets for moderation',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Get Reviews for Moderation
async function getModerationReviews(request) {
    try {
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        
        const offset = (page - 1) * limit;

        const reviews = await globalThis.DB.prepare(`
            SELECT 
                pr.*,
                u.name as reviewer_name,
                u.email as reviewer_email,
                p.name as pet_name,
                seller.name as seller_name
            FROM reviews pr
            JOIN users u ON pr.reviewer_id = u.id
            JOIN pets p ON pr.pet_id = p.id
            JOIN users seller ON pr.reviewee_id = seller.id
            WHERE pr.is_verified = 0
            ORDER BY pr.created_at ASC
            LIMIT ? OFFSET ?
        `).bind(limit, offset).all();

        const totalResult = await globalThis.DB.prepare(`
            SELECT COUNT(*) as total
            FROM reviews 
            WHERE is_verified = 0
        `).first();

        return new Response(JSON.stringify({
            reviews: reviews.results || [],
            pagination: {
                page,
                limit,
                total: totalResult?.total || 0,
                totalPages: Math.ceil((totalResult?.total || 0) / limit)
            }
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Moderation reviews error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error loading reviews for moderation',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Approve Content
async function approveContent(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user || !['admin', 'support'].includes(user.role)) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const { contentType, contentId, reason } = await request.json();

        if (!contentType || !contentId) {
            return new Response(JSON.stringify({ 
                message: 'Content type and ID are required' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        let result;
        switch (contentType) {
            case 'pet':
                result = await globalThis.DB.prepare(`
                    UPDATE pets 
                    SET status = 'available', approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now')
                    WHERE id = ?
                `).bind(user.id, contentId).run();
                break;
                
            case 'review':
                result = await globalThis.DB.prepare(`
                    UPDATE pet_reviews 
                    SET is_approved = 1, approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now')
                    WHERE id = ?
                `).bind(user.id, contentId).run();
                break;
                
            default:
                return new Response(JSON.stringify({ 
                    message: 'Invalid content type' 
                }), {
                    status: 400,
                    headers: { 'Content-Type': 'application/json' }
                });
        }

        // Log the moderation action
        await globalThis.DB.prepare(`
            INSERT INTO admin_actions (admin_id, action, reason, created_at)
            VALUES (?, ?, ?, datetime('now'))
        `).bind(user.id, `approve_${contentType}`, reason || 'Content approved').run();

        return new Response(JSON.stringify({
            message: `${contentType} approved successfully`,
            changes: result.changes
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Approve content error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error approving content',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// Reject Content
async function rejectContent(request) {
    try {
        const user = await verifyJWTFromRequest(request);
        if (!user || !['admin', 'support'].includes(user.role)) {
            return new Response(JSON.stringify({ message: 'Unauthorized' }), {
                status: 401,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const { contentType, contentId, reason } = await request.json();

        if (!contentType || !contentId || !reason) {
            return new Response(JSON.stringify({ 
                message: 'Content type, ID, and reason are required' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        let result;
        switch (contentType) {
            case 'pet':
                result = await globalThis.DB.prepare(`
                    UPDATE pets 
                    SET status = 'rejected', rejection_reason = ?, rejected_by = ?, rejected_at = datetime('now'), updated_at = datetime('now')
                    WHERE id = ?
                `).bind(reason, user.id, contentId).run();
                break;
                
            case 'review':
                result = await globalThis.DB.prepare(`
                    UPDATE pet_reviews 
                    SET is_approved = 0, rejection_reason = ?, rejected_by = ?, rejected_at = datetime('now'), updated_at = datetime('now')
                    WHERE id = ?
                `).bind(reason, user.id, contentId).run();
                break;
                
            default:
                return new Response(JSON.stringify({ 
                    message: 'Invalid content type' 
                }), {
                    status: 400,
                    headers: { 'Content-Type': 'application/json' }
                });
        }

        // Log the moderation action
        await globalThis.DB.prepare(`
            INSERT INTO admin_actions (admin_id, action, reason, created_at)
            VALUES (?, ?, ?, datetime('now'))
        `).bind(user.id, `reject_${contentType}`, reason).run();

        return new Response(JSON.stringify({
            message: `${contentType} rejected successfully`,
            changes: result.changes
        }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Reject content error:', error);
        return new Response(JSON.stringify({ 
            message: 'Error rejecting content',
            error: error.message 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

// ==============================================
// SUPPORT CHAT FUNCTIONS
// ==============================================

async function handleSupportChat(request) {
    try {
        const { message, userId, guestName, timestamp } = await request.json();
        
        if (!message || !message.trim()) {
            return new Response(JSON.stringify({ 
                success: false, 
                message: 'Message is required' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Simple auto-reply logic
        const reply = generateSupportReply(message);
        
        // Log the chat interaction
        await globalThis.DB.prepare(`
            INSERT INTO system_logs (level, message, context, user_id, created_at)
            VALUES (?, ?, ?, ?, datetime('now'))
        `).bind(
            'info', 
            'Support chat interaction',
            JSON.stringify({ 
                userMessage: message, 
                botReply: reply, 
                guestName,
                timestamp 
            }),
            userId || null
        ).run();

        return new Response(JSON.stringify({
            success: true,
            reply: reply,
            timestamp: new Date().toISOString()
        }), {
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Error handling support chat:', error);
        return new Response(JSON.stringify({ 
            success: false, 
            message: 'Error processing chat message' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

function generateSupportReply(userMessage) {
    const lowerMessage = userMessage.toLowerCase();
    
    if (lowerMessage.includes('tài khoản') || lowerMessage.includes('đăng nhập')) {
        return '🔐 Tôi hiểu bạn cần hỗ trợ về tài khoản. Bạn gặp vấn đề gì cụ thể? Quên mật khẩu, không đăng nhập được, hay cần đổi thông tin?';
    } else if (lowerMessage.includes('giao dịch') || lowerMessage.includes('thanh toán')) {
        return '💳 Về vấn đề giao dịch, tôi có thể hỗ trợ bạn kiểm tra lịch sử, hoàn tiền, hoặc các vấn đề thanh toán. Bạn có thể mô tả chi tiết hơn không?';
    } else if (lowerMessage.includes('đăng tin') || lowerMessage.includes('thú cưng')) {
        return '🐾 Để đăng tin bán thú cưng hiệu quả, bạn cần: 1) Ảnh chất lượng cao, 2) Mô tả chi tiết, 3) Giá cả hợp lý. Bạn cần hỗ trợ phần nào cụ thể?';
    } else if (lowerMessage.includes('lỗi') || lowerMessage.includes('không')) {
        return '🔧 Tôi sẽ giúp bạn khắc phục lỗi kỹ thuật. Vui lòng mô tả lỗi bạn gặp: không tải được trang, lỗi thanh toán, hay lỗi upload ảnh?';
    } else {
        return '🤝 Cảm ơn bạn đã liên hệ! Tôi đã ghi nhận câu hỏi của bạn. Đội ngũ hỗ trợ sẽ phản hồi trong thời gian sớm nhất. Bạn có câu hỏi gì khác không?';
    }
}

async function handleSupportUpload(request) {
    try {
        const formData = await request.formData();
        const file = formData.get('file');
        const userId = formData.get('userId');
        
        if (!file) {
            return new Response(JSON.stringify({ 
                success: false, 
                message: 'No file provided' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Validate file type and size
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
        const maxSize = 10 * 1024 * 1024; // 10MB

        if (!allowedTypes.includes(file.type)) {
            return new Response(JSON.stringify({ 
                success: false, 
                message: 'File type not allowed' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        if (file.size > maxSize) {
            return new Response(JSON.stringify({ 
                success: false, 
                message: 'File too large (max 10MB)' 
            }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // Generate unique filename
        const timestamp = Date.now();
        const extension = file.name.split('.').pop();
        const filename = `support/${timestamp}_${userId || 'guest'}.${extension}`;

        // Upload to R2 bucket
        await globalThis.BUCKET.put(filename, file, {
            httpMetadata: {
                contentType: file.type,
            }
        });

        // Log the upload
        await globalThis.DB.prepare(`
            INSERT INTO system_logs (level, message, context, user_id, created_at)
            VALUES (?, ?, ?, ?, datetime('now'))
        `).bind(
            'info', 
            'Support file upload',
            JSON.stringify({ 
                filename, 
                originalName: file.name,
                size: file.size,
                type: file.type
            }),
            userId || null
        ).run();

        return new Response(JSON.stringify({
            success: true,
            message: 'File uploaded successfully',
            filename: filename,
            url: `https://cdn.zewk.fun/${filename}`
        }), {
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Error handling support file upload:', error);
        return new Response(JSON.stringify({ 
            success: false, 
            message: 'Error uploading file' 
        }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
