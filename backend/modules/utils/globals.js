// ==============================================
// GLOBAL VARIABLES SETUP
// ==============================================

export function setupGlobals(env) {
    globalThis.DB = env.DB;
    globalThis.BUCKET = env.BUCKET;
    globalThis.CACHE = env.CACHE;
    globalThis.JWT_SECRET = env.JWT_SECRET || 'your-secret-key-change-in-production';
}

export function getDB() {
    if (!globalThis.DB) {
        throw new Error('Database not initialized');
    }
    return globalThis.DB;
}

export function getBucket() {
    return globalThis.BUCKET;
}

export function getJWTSecret() {
    return globalThis.JWT_SECRET || 'your-secret-key-change-in-production';
}
