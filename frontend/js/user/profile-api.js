/**
 * Profile API Module
 * Handles user profile data fetching and updates
 */

import { API_BASE } from '../core/config.js';

// Cache for user profile data
const userDataCache = {
    data: null,
    lastUpdated: null,
    cacheTimeout: 5 * 60 * 1000, // 5 minutes
    cachedVersion: null
};

/**
 * Load enhanced user data with caching and version control
 * @param {Object} currentUser - Current user object
 * @param {boolean} forceRefresh - Force refresh from API
 * @returns {Promise<Object>} Enhanced user data
 */
export async function loadEnhancedUserData(currentUser, forceRefresh = false) {
    if (!currentUser) return null;
    
    const now = Date.now();
    
    // Check if we have version data to compare
    const storedVersions = JSON.parse(localStorage.getItem('dataVersions') || '{}');
    const currentVersionUser = storedVersions.Version_User;
    
    // Check if we have cached data with version info
    if (!forceRefresh && userDataCache.data && userDataCache.lastUpdated && 
        userDataCache.cachedVersion && currentVersionUser && 
        userDataCache.cachedVersion === currentVersionUser &&
        (now - userDataCache.lastUpdated) < userDataCache.cacheTimeout) {
        console.log('Using cached user data (version unchanged):', currentVersionUser);
        return userDataCache.data;
    }
    
    // Return cached data if still valid and not forcing refresh (fallback for no version)
    if (!forceRefresh && userDataCache.data && userDataCache.lastUpdated && 
        (now - userDataCache.lastUpdated) < userDataCache.cacheTimeout && !currentVersionUser) {
        console.log('Using cached user data (no version check available)');
        return userDataCache.data;
    }

    try {
        console.log('Fetching fresh user data (version changed or cache expired)');
        const response = await fetch(`${API_BASE}/api/users/${currentUser.uuid || currentUser.id}`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            
            // Backend returns { success: true, user: {...} }
            const userData = data.user || data.data || data;
            
            // Update cache with version info
            userDataCache.data = userData;
            userDataCache.lastUpdated = now;
            userDataCache.cachedVersion = currentVersionUser;
            
            console.log('Cached user data with version:', currentVersionUser);
            
            return userData;
        } else {
            throw new Error('Failed to fetch enhanced user data');
        }
    } catch (error) {
        console.error('Enhanced user data load error:', error);
        return userDataCache.data; // Return cached data as fallback
    }
}

/**
 * Invalidate user data cache
 */
export function invalidateUserDataCache() {
    userDataCache.data = null;
    userDataCache.lastUpdated = null;
    userDataCache.cachedVersion = null;
    console.log('User data cache invalidated');
}

/**
 * Update user profile
 * @param {string} userId - User ID
 * @param {Object} userData - User data to update
 * @returns {Promise<Object>} Updated user data
 */
export async function updateUserProfile(userId, userData) {
    try {
        const response = await fetch(`${API_BASE}/api/users/${userId}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(userData)
        });
        
        if (response.ok) {
            const result = await response.json();
            
            // Invalidate cache after update
            invalidateUserDataCache();
            
            return result;
        } else {
            throw new Error('Update failed');
        }
    } catch (error) {
        console.error('Update profile error:', error);
        throw error;
    }
}

/**
 * Upload user avatar
 * @param {File} file - Avatar file
 * @returns {Promise<string>} Avatar URL
 */
export async function uploadAvatar(file) {
    try {
        const formData = new FormData();
        // Backend expects field name 'file', not 'avatar'
        formData.append('file', file);
        
        const response = await fetch(`${API_BASE}/api/upload/avatar`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: formData
        });
        
        const result = await response.json();
        
        if (response.ok && result.success) {
            // Invalidate cache after avatar update
            invalidateUserDataCache();
            
            // Backend returns 'url', not 'avatar_url'
            return result.url;
        } else {
            throw new Error(result.message || 'Avatar upload failed');
        }
    } catch (error) {
        console.error('Avatar upload error:', error);
        throw error;
    }
}

/**
 * Fetch user by ID
 * @param {string} userId - User ID
 * @returns {Promise<Object>} User data
 */
export async function fetchUserById(userId) {
    try {
        const response = await fetch(`${API_BASE}/api/users/${userId}`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        if (response.ok) {
            return await response.json();
        } else {
            throw new Error('Failed to fetch user');
        }
    } catch (error) {
        console.error('Fetch user error:', error);
        throw error;
    }
}

/**
 * Update user balance
 * @param {string} userId - User ID
 * @returns {Promise<number>} Updated balance
 */
export async function fetchUserBalance(userId) {
    try {
        const userData = await fetchUserById(userId);
        return userData.balance || 0;
    } catch (error) {
        console.error('Fetch balance error:', error);
        return 0;
    }
}
