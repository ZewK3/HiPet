// ==============================================
// STATE MANAGEMENT MODULE
// ==============================================

import { SecurityManager } from './security.js';

/**
 * Global application state
 */
class StateManager {
    constructor() {
        this.currentUser = null;
        this.pets = [];
        this.currentChat = null;
        this.userDataCache = {
            data: null,
            lastUpdated: null,
            cachedVersion: null,
            cacheTimeout: 5 * 60 * 1000 // 5 minutes
        };
    }

    // User management
    setCurrentUser(user) {
        if (user) {
            // Sanitize and encrypt user data before storage
            const sanitized = SecurityManager.sanitizeUserData(user);
            this.currentUser = sanitized;
            SecurityManager.setSecureItem('currentUser', sanitized);
        } else {
            this.currentUser = null;
            SecurityManager.removeSecureItem('currentUser');
        }
    }

    getCurrentUser() {
        if (!this.currentUser) {
            this.currentUser = SecurityManager.getSecureItem('currentUser');
        }
        return this.currentUser;
    }

    isLoggedIn() {
        return !!this.getCurrentUser() && !!this.getAuthToken();
    }

    // Auth token management
    setAuthToken(token) {
        if (token) {
            localStorage.setItem('authToken', token);
        } else {
            localStorage.removeItem('authToken');
        }
    }

    getAuthToken() {
        return localStorage.getItem('authToken');
    }

    // Pets management
    setPets(pets) {
        this.pets = pets || [];
    }

    getPets() {
        return this.pets;
    }

    addPet(pet) {
        this.pets.push(pet);
    }

    updatePet(petId, updatedData) {
        const index = this.pets.findIndex(p => p.id === petId || p.uuid === petId);
        if (index !== -1) {
            this.pets[index] = { ...this.pets[index], ...updatedData };
        }
    }

    removePet(petId) {
        this.pets = this.pets.filter(p => p.id !== petId && p.uuid !== petId);
    }

    // Chat management
    setCurrentChat(chat) {
        this.currentChat = chat;
    }

    getCurrentChat() {
        return this.currentChat;
    }

    // User data cache management
    getCachedUserData() {
        const now = Date.now();
        if (this.userDataCache.data && 
            this.userDataCache.lastUpdated &&
            (now - this.userDataCache.lastUpdated) < this.userDataCache.cacheTimeout) {
            return this.userDataCache.data;
        }
        return null;
    }

    setCachedUserData(data, version = null) {
        this.userDataCache.data = data;
        this.userDataCache.lastUpdated = Date.now();
        this.userDataCache.cachedVersion = version;
    }

    invalidateUserDataCache() {
        this.userDataCache.data = null;
        this.userDataCache.lastUpdated = null;
        this.userDataCache.cachedVersion = null;
    }

    // Data versions management (for cache invalidation)
    getDataVersions() {
        return JSON.parse(localStorage.getItem('dataVersions') || '{}');
    }

    setDataVersions(versions) {
        localStorage.setItem('dataVersions', JSON.stringify(versions));
    }

    getDataVersion(key) {
        const versions = this.getDataVersions();
        return versions[key];
    }

    setDataVersion(key, version) {
        const versions = this.getDataVersions();
        versions[key] = version;
        this.setDataVersions(versions);
    }

    // Clear all state (logout)
    clearState() {
        this.currentUser = null;
        this.pets = [];
        this.currentChat = null;
        this.invalidateUserDataCache();
        
        // Clear localStorage
        localStorage.removeItem('authToken');
        localStorage.removeItem('dataVersions');
        SecurityManager.removeSecureItem('currentUser');
    }
}

// Create singleton instance
export const state = new StateManager();

// Export convenience functions
export const getCurrentUser = () => state.getCurrentUser();
export const setCurrentUser = (user) => state.setCurrentUser(user);
export const updateCurrentUser = (user) => state.setCurrentUser(user);
export const clearUserState = () => state.clearState();
export const isLoggedIn = () => state.isLoggedIn();
export const getAuthToken = () => state.getAuthToken();
export const setAuthToken = (token) => state.setAuthToken(token);
export const getPets = () => state.getPets();
export const setPets = (pets) => state.setPets(pets);
export const getCurrentChat = () => state.getCurrentChat();
export const setCurrentChat = (chat) => state.setCurrentChat(chat);
export const getCachedUserData = () => state.getCachedUserData();
export const setCachedUserData = (data, version) => state.setCachedUserData(data, version);
export const invalidateUserDataCache = () => state.invalidateUserDataCache();

export default state;
