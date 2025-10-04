/**
 * Authentication API Module
 * Handles all authentication-related API calls
 */

import { API_BASE } from '../core/config.js';
import { state } from '../core/state.js';
import { SecurityManager } from '../core/security.js';
import { apiCache } from '../core/cache.js';

/**
 * Login user with email and password
 * @param {string} email - User email
 * @param {string} password - User password
 * @returns {Promise<{success: boolean, user?: object, token?: string, message?: string}>}
 */
export async function login(email, password) {
    try {
        const response = await fetch(`${API_BASE}/api/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (data.success && data.token) {
            // Store token
            localStorage.setItem('authToken', data.token);
            
            // Store user data securely and sanitized
            const sanitizedUser = SecurityManager.sanitizeUserData(data.user);
            SecurityManager.setSecureItem('currentUser', sanitizedUser);
            
            // Update global state
            state.setCurrentUser(data.user);
            
            return {
                success: true,
                user: data.user,
                token: data.token
            };
        } else {
            return {
                success: false,
                message: data.message || 'Đăng nhập thất bại'
            };
        }
    } catch (error) {
        console.error('Login error:', error);
        return {
            success: false,
            message: 'Có lỗi xảy ra khi đăng nhập'
        };
    }
}

/**
 * Register new user
 * @param {Object} userData - User registration data
 * @param {string} userData.name - User name
 * @param {string} userData.email - User email
 * @param {string} userData.password - User password
 * @param {string} [userData.phone] - User phone (optional)
 * @returns {Promise<{success: boolean, message: string}>}
 */
export async function register({ name, email, password, phone }) {
    try {
        console.log('Sending registration request:', { name, email, phone, passwordLength: password.length });
        
        const response = await fetch(`${API_BASE}/api/auth/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name, email, password, phone })
        });
        
        console.log('Registration response status:', response.status);
        
        let data;
        try {
            data = await response.json();
            console.log('Registration response data:', data);
        } catch (parseError) {
            console.error('Failed to parse response JSON:', parseError);
            return {
                success: false,
                message: 'Phản hồi từ server không hợp lệ'
            };
        }
        
        if (data.success) {
            return {
                success: true,
                message: data.message || 'Đăng ký thành công! Vui lòng đăng nhập.'
            };
        } else {
            // Show detailed error message
            const errorMsg = data.message || `Đăng ký thất bại`;
            const errorDetails = data.details ? ` - ${data.details}` : '';
            const errorCode = data.error ? ` [${data.error}]` : '';
            
            console.error('Registration failed:', {
                status: response.status,
                message: data.message,
                error: data.error,
                details: data.details
            });
            
            return {
                success: false,
                message: errorMsg + errorDetails + errorCode
            };
        }
    } catch (error) {
        console.error('Register error:', error);
        
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            return {
                success: false,
                message: 'Không thể kết nối đến server. Vui lòng kiểm tra kết nối mạng.'
            };
        } else {
            return {
                success: false,
                message: 'Có lỗi xảy ra khi đăng ký: ' + error.message
            };
        }
    }
}

/**
 * Verify authentication token
 * @param {string} token - JWT token
 * @returns {Promise<{success: boolean, user?: object, versions?: object}>}
 */
export async function verifyToken(token) {
    try {
        // Use caching for auth verification
        const cacheKey = `auth-verify-${token}`;
        const result = await apiCache.getOrFetch(cacheKey, async () => {
            const response = await fetch(`${API_BASE}/api/auth/verify`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            const data = await response.json();
            
            if (data.success && data.user) {
                return { success: true, user: data.user, versions: data.versions };
            } else {
                return { success: false };
            }
        }, 300000); // 5 minutes cache
        
        if (result.success) {
            // Update global state
            state.setCurrentUser(result.user);
            
            // Store versions for cache management
            if (result.versions) {
                localStorage.setItem('dataVersions', JSON.stringify(result.versions));
                console.log('Stored data versions:', result.versions);
            }
            
            return result;
        } else {
            return { success: false };
        }
    } catch (error) {
        console.error('Token verification error:', error);
        return { success: false };
    }
}

/**
 * Logout user
 */
export function logout() {
    // Clear user state
    state.setCurrentUser(null);
    
    // Clear storage
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    
    // Clear cache
    apiCache.clear();
}

/**
 * Check if user is currently logged in
 * @returns {boolean}
 */
export function isLoggedIn() {
    return state.isLoggedIn();
}

/**
 * Get current user
 * @returns {object|null}
 */
export function getCurrentUser() {
    return state.getCurrentUser();
}

/**
 * Get authentication token from storage
 * @returns {string|null}
 */
export function getAuthToken() {
    return localStorage.getItem('authToken');
}

/**
 * Validate email format
 * @param {string} email
 * @returns {boolean}
 */
export function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * Validate password strength
 * @param {string} password
 * @returns {{valid: boolean, message?: string}}
 */
export function validatePassword(password) {
    if (password.length < 6) {
        return {
            valid: false,
            message: 'Mật khẩu phải có ít nhất 6 ký tự'
        };
    }
    return { valid: true };
}

/**
 * Initialize authentication on page load
 */
export async function initAuth() {
    const token = getAuthToken();
    if (token) {
        // Verify token with backend
        const result = await verifyToken(token);
        return result.success;
    }
    return false;
}
