/**
 * Token Management Module
 * Handles JWT token storage, parsing, and validation
 */

/**
 * Store authentication token
 * @param {string} token - JWT token
 */
export function setToken(token) {
    localStorage.setItem('authToken', token);
}

/**
 * Get authentication token
 * @returns {string|null}
 */
export function getToken() {
    return localStorage.getItem('authToken');
}

/**
 * Remove authentication token
 */
export function removeToken() {
    localStorage.removeItem('authToken');
}

/**
 * Check if token exists
 * @returns {boolean}
 */
export function hasToken() {
    return !!getToken();
}

/**
 * Parse JWT token to get payload
 * @param {string} token - JWT token
 * @returns {object|null} - Decoded payload or null if invalid
 */
export function parseToken(token) {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
            atob(base64)
                .split('')
                .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join('')
        );
        return JSON.parse(jsonPayload);
    } catch (error) {
        console.error('Error parsing token:', error);
        return null;
    }
}

/**
 * Check if token is expired
 * @param {string} token - JWT token
 * @returns {boolean} - True if expired, false otherwise
 */
export function isTokenExpired(token) {
    const payload = parseToken(token);
    if (!payload || !payload.exp) {
        return true;
    }
    
    // Check if token expiration time has passed
    const expirationTime = payload.exp * 1000; // Convert to milliseconds
    return Date.now() >= expirationTime;
}

/**
 * Get token expiration date
 * @param {string} token - JWT token
 * @returns {Date|null}
 */
export function getTokenExpirationDate(token) {
    const payload = parseToken(token);
    if (!payload || !payload.exp) {
        return null;
    }
    return new Date(payload.exp * 1000);
}

/**
 * Get time until token expires (in milliseconds)
 * @param {string} token - JWT token
 * @returns {number} - Milliseconds until expiration, or 0 if expired
 */
export function getTimeUntilExpiration(token) {
    const expirationDate = getTokenExpirationDate(token);
    if (!expirationDate) {
        return 0;
    }
    
    const timeRemaining = expirationDate.getTime() - Date.now();
    return Math.max(0, timeRemaining);
}

/**
 * Check if token needs refresh (expires in less than 5 minutes)
 * @param {string} token - JWT token
 * @returns {boolean}
 */
export function needsRefresh(token) {
    const timeRemaining = getTimeUntilExpiration(token);
    const fiveMinutes = 5 * 60 * 1000;
    return timeRemaining > 0 && timeRemaining < fiveMinutes;
}

/**
 * Get user ID from token
 * @param {string} token - JWT token
 * @returns {string|null}
 */
export function getUserIdFromToken(token) {
    const payload = parseToken(token);
    // Support both 'id' and 'uuid' fields for backward compatibility
    return payload?.uuid || payload?.id || null;
}

/**
 * Get user email from token
 * @param {string} token - JWT token
 * @returns {string|null}
 */
export function getUserEmailFromToken(token) {
    const payload = parseToken(token);
    return payload?.email || null;
}

/**
 * Get user role from token
 * @param {string} token - JWT token
 * @returns {string|null}
 */
export function getUserRoleFromToken(token) {
    const payload = parseToken(token);
    return payload?.role || null;
}

/**
 * Create authorization header with token
 * @param {string} [token] - JWT token (defaults to stored token)
 * @returns {object} - Headers object with Authorization
 */
export function createAuthHeader(token = null) {
    const authToken = token || getToken();
    if (!authToken) {
        return {};
    }
    return {
        'Authorization': `Bearer ${authToken}`
    };
}

/**
 * Validate token format (basic check)
 * @param {string} token - JWT token
 * @returns {boolean}
 */
export function isValidTokenFormat(token) {
    if (!token || typeof token !== 'string') {
        return false;
    }
    
    // JWT should have 3 parts separated by dots
    const parts = token.split('.');
    return parts.length === 3;
}

/**
 * Get token information for debugging
 * @param {string} [token] - JWT token (defaults to stored token)
 * @returns {object|null}
 */
export function getTokenInfo(token = null) {
    const authToken = token || getToken();
    if (!authToken) {
        return null;
    }
    
    const payload = parseToken(authToken);
    if (!payload) {
        return null;
    }
    
    return {
        userId: getUserIdFromToken(authToken),
        email: getUserEmailFromToken(authToken),
        role: getUserRoleFromToken(authToken),
        expiresAt: getTokenExpirationDate(authToken),
        timeRemaining: getTimeUntilExpiration(authToken),
        isExpired: isTokenExpired(authToken),
        needsRefresh: needsRefresh(authToken),
        payload
    };
}
