// ==============================================
// API CACHE MODULE
// ==============================================

/**
 * Advanced caching system for API responses
 */
export class APICache {
    constructor() {
        this.cache = new Map();
        this.versions = {};
    }

    /**
     * Generate cache key from URL and params
     */
    generateKey(url, params = {}) {
        const paramStr = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&');
        return `${url}?${paramStr}`;
    }

    /**
     * Store data in cache with version tracking
     */
    set(key, data, ttl = 300000, version = null) { // default 5 minutes
        this.cache.set(key, {
            data,
            timestamp: Date.now(),
            ttl,
            version
        });
    }

    /**
     * Get data from cache if valid
     */
    get(key, currentVersion = null) {
        const cached = this.cache.get(key);
        
        if (!cached) return null;

        const now = Date.now();
        const isExpired = (now - cached.timestamp) > cached.ttl;

        // Check version mismatch
        if (currentVersion && cached.version && cached.version !== currentVersion) {
            console.log(`🔄 Cache invalidated for ${key} - version changed`);
            this.cache.delete(key);
            return null;
        }

        if (isExpired) {
            this.cache.delete(key);
            return null;
        }

        console.log(`✅ Cache hit for ${key}`);
        return cached.data;
    }

    /**
     * Check if cache entry exists and is valid
     */
    has(key) {
        return this.get(key) !== null;
    }

    /**
     * Invalidate specific cache entry
     */
    invalidate(key) {
        this.cache.delete(key);
        console.log(`❌ Cache invalidated: ${key}`);
    }

    /**
     * Invalidate all cache entries matching pattern
     */
    invalidatePattern(pattern) {
        let count = 0;
        for (const key of this.cache.keys()) {
            if (key.includes(pattern)) {
                this.cache.delete(key);
                count++;
            }
        }
        console.log(`❌ Invalidated ${count} cache entries matching: ${pattern}`);
    }

    /**
     * Clear all cache
     */
    clear() {
        this.cache.clear();
        console.log('🗑️ All cache cleared');
    }

    /**
     * Get cache statistics
     */
    getStats() {
        return {
            size: this.cache.size,
            keys: Array.from(this.cache.keys())
        };
    }

    /**
     * Get from cache or fetch and cache
     * @param {string} key - Cache key
     * @param {Function} fetchFn - Async function to fetch data
     * @param {number} ttl - Time to live in milliseconds
     * @returns {Promise<any>}
     */
    async getOrFetch(key, fetchFn, ttl = 300000) {
        const cached = this.get(key);
        if (cached !== null) {
            return cached;
        }

        try {
            const data = await fetchFn();
            this.set(key, data, ttl);
            return data;
        } catch (error) {
            console.error(`Failed to fetch for cache key ${key}:`, error);
            throw error;
        }
    }
}

// Create singleton instance
export const apiCache = new APICache();

export default apiCache;
