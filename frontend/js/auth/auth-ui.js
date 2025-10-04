/**
 * Authentication UI Module
 * Handles UI interactions for login and registration
 */

import { login, register, logout, validateEmail, validatePassword } from './auth-api.js';

// Forward declare functions that will be imported from other modules
let showModal, closeModal, showNotification, updateWalletDisplay;
let loadConversations, updateUserBalance, updateMobileUserSection;

/**
 * Initialize dependencies from other modules
 * Call this after all modules are loaded
 */
export function initAuthUI(dependencies) {
    ({ 
        showModal, 
        closeModal, 
        showNotification,
        updateWalletDisplay,
        loadConversations,
        updateUserBalance,
        updateMobileUserSection
    } = dependencies);
}

/**
 * Show login modal
 */
export function showLoginModal() {
    if (showModal) {
        showModal('login-modal');
    }
}

/**
 * Show register modal
 */
export function showRegisterModal() {
    if (showModal) {
        showModal('register-modal');
    }
}

/**
 * Switch from login to register
 */
export function switchToRegister() {
    if (closeModal && showModal) {
        closeModal('login-modal');
        showModal('register-modal');
    }
}

/**
 * Switch from register to login
 */
export function switchToLogin() {
    if (closeModal && showModal) {
        closeModal('register-modal');
        showModal('login-modal');
    }
}

/**
 * Handle login form submission
 * @param {Event} e - Form submit event
 */
export async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    const result = await login(email, password);
    
    if (result.success) {
        updateUIForLoggedInUser();
        closeModal('login-modal');
        showNotification('Đăng nhập thành công!', 'success');
    } else {
        showNotification(result.message, 'error');
    }
}

/**
 * Handle register form submission
 * @param {Event} e - Form submit event
 */
export async function handleRegister(e) {
    e.preventDefault();
    
    const name = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const phone = document.getElementById('register-phone').value.trim();
    
    // Client-side validation
    if (!name || !email || !password) {
        showNotification('Vui lòng điền đầy đủ thông tin bắt buộc', 'error');
        return;
    }
    
    // Validate password
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
        showNotification(passwordValidation.message, 'error');
        return;
    }
    
    // Validate email
    if (!validateEmail(email)) {
        showNotification('Email không đúng định dạng', 'error');
        return;
    }
    
    const result = await register({ name, email, password, phone });
    
    if (result.success) {
        showNotification(result.message, 'success');
        closeModal('register-modal');
        showLoginModal();
    } else {
        showNotification(result.message, 'error');
    }
}

/**
 * Handle logout
 */
export function handleLogout() {
    logout();
    updateUIForLoggedOutUser();
    showNotification('Đã đăng xuất thành công', 'success');
}

/**
 * Update UI for logged in user
 */
export async function updateUIForLoggedInUser() {
    // Update auth section visibility
    const authSection = document.getElementById('auth-buttons');
    const userSection = document.getElementById('user-menu');
    const notificationCenter = document.getElementById('notification-center');
    
    if (authSection) authSection.style.display = 'none';
    if (userSection) userSection.style.display = 'flex';
    if (notificationCenter) notificationCenter.style.display = 'flex';
    
    // Get current user from state (imported from auth-api)
    const { getCurrentUser } = await import('./auth-api.js');
    const currentUser = getCurrentUser();
    
    // Update username display (multiple locations)
    const usernameElement = document.getElementById('username');
    const dropdownUsername = document.getElementById('dropdown-username');
    
    if (usernameElement) {
        usernameElement.textContent = currentUser?.name || 'User';
    }
    
    if (dropdownUsername) {
        dropdownUsername.textContent = currentUser?.name || 'User';
    }
    
    // Update avatar display
    const userAvatar = document.querySelector('.user-avatar');
    if (userAvatar && currentUser?.avatar_url) {
        userAvatar.src = currentUser.avatar_url;
    }
    
    // Update other UI elements if they exist
    const sellFormContainer = document.getElementById('sell-form-container');
    const authRequired = document.getElementById('auth-required');
    
    if (sellFormContainer) sellFormContainer.style.display = 'block';
    if (authRequired) authRequired.style.display = 'none';
    
    // Call other update functions if available
    if (updateWalletDisplay) updateWalletDisplay();
    if (updateMobileUserSection) updateMobileUserSection();
    
    // Load user-specific data
    if (loadConversations) loadConversations();
    if (updateUserBalance) updateUserBalance();
}

/**
 * Update UI for logged out user
 */
export function updateUIForLoggedOutUser() {
    // Update auth section visibility
    const authSection = document.getElementById('auth-buttons');
    const userSection = document.getElementById('user-menu');
    const notificationCenter = document.getElementById('notification-center');
    
    if (authSection) authSection.style.display = 'flex';
    if (userSection) userSection.style.display = 'none';
    if (notificationCenter) notificationCenter.style.display = 'none';
    
    // Update other UI elements if they exist
    const sellFormContainer = document.getElementById('sell-form-container');
    const authRequired = document.getElementById('auth-required');
    
    if (sellFormContainer) sellFormContainer.style.display = 'none';
    if (authRequired) authRequired.style.display = 'block';
    
    if (updateMobileUserSection) updateMobileUserSection();
}

/**
 * Check if user needs to login and show modal if needed
 * @returns {boolean} - True if user is logged in, false otherwise
 */
export async function requireAuth() {
    const { isLoggedIn } = await import('./auth-api.js');
    
    if (!isLoggedIn()) {
        showLoginModal();
        return false;
    }
    return true;
}
