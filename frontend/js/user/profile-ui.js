/**
 * Profile UI Module
 * Handles user profile display and editing interface
 */

import { loadEnhancedUserData, updateUserProfile, uploadAvatar } from './profile-api.js';
import { formatPrice } from '../ui/formatters.js';
import { getCurrentUser, updateCurrentUser } from '../core/state.js';

/**
 * Load and display user profile
 */
export async function loadUserProfile() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    try {
        // Use enhanced user API that includes pets and stats
        const userData = await loadEnhancedUserData(currentUser);
        
        console.log('Enhanced user profile data:', userData);
        
        // Display user profile with enhanced data
        displayUserProfile(userData);
        
    } catch (error) {
        console.error('Load profile error:', error);
        displayUserProfile(currentUser);
    }
}

/**
 * Display user profile
 * @param {Object} user - User data
 */
export function displayUserProfile(user) {
    console.log('Displaying user profile:', user);
    
    if (!user) {
        console.error('❌ Cannot display profile: user is null');
        return;
    }
    
    // Update avatar in profile modal
    const avatar = document.getElementById('current-avatar');
    if (avatar) {
        const avatarUrl = user.avatar_url || user.avatar || '/frontend/images/default-avatar.svg';
        avatar.src = avatarUrl;
        
        // Make avatar clickable for upload
        avatar.style.cursor = 'pointer';
        avatar.title = 'Click để thay đổi ảnh đại diện';
        
        // Remove existing click handler if any
        avatar.removeEventListener('click', triggerAvatarUpload);
        // Add click handler
        avatar.addEventListener('click', triggerAvatarUpload);
    }
    
    // Update all other avatar elements throughout the app
    const allAvatars = document.querySelectorAll('.user-avatar, .mobile-user-avatar');
    allAvatars.forEach(el => {
        if (el.tagName === 'IMG') {
            el.src = user.avatar_url || user.avatar || '/frontend/images/default-avatar.svg';
        }
    });
    
    // Update display info
    const displayName = document.getElementById('profile-display-name');
    const displayEmail = document.getElementById('profile-display-email');
    const displayPhone = document.getElementById('profile-display-phone');
    const displayLocation = document.getElementById('profile-display-location');
    
    if (displayName) displayName.textContent = user.name || 'Chưa cập nhật';
    if (displayEmail) displayEmail.innerHTML = `<i class="fas fa-envelope"></i> ${user.email || 'Chưa cập nhật'}`;
    if (displayPhone) displayPhone.innerHTML = `<i class="fas fa-phone"></i> ${user.phone || 'Chưa cập nhật'}`;
    if (displayLocation) displayLocation.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${user.location || 'Chưa cập nhật'}`;
    
    // Update stats with enhanced data
    const balance = document.getElementById('profile-balance');
    const sales = document.getElementById('profile-sales');
    const rating = document.getElementById('profile-rating');
    
    if (balance) balance.textContent = formatPrice(user.balance || 0);
    if (sales) sales.textContent = user.stats?.sold_pets || user.total_sales || 0;
    if (rating) rating.textContent = `${user.stats?.avg_rating || user.rating || 0}/5`;
    
    // Update additional pet stats if elements exist
    const totalPets = document.getElementById('profile-total-pets');
    const totalViews = document.getElementById('profile-total-views');
    const availablePets = document.getElementById('profile-available-pets');
    
    if (totalPets) totalPets.textContent = user.stats?.total_pets || 0;
    if (totalViews) totalViews.textContent = user.stats?.total_views || 0;
    if (availablePets) availablePets.textContent = user.stats?.available_pets || 0;
}

/**
 * Enable profile edit mode
 */
export function enableProfileEdit() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    document.getElementById('profile-view-mode').style.display = 'none';
    document.getElementById('profile-edit-mode').style.display = 'block';
    
    // Populate edit form with current data
    const editName = document.getElementById('edit-name');
    const editEmail = document.getElementById('edit-email');
    const editPhone = document.getElementById('edit-phone');
    const editLocation = document.getElementById('edit-location');
    
    if (editName) editName.value = currentUser.name || '';
    if (editEmail) editEmail.value = currentUser.email || '';
    if (editPhone) editPhone.value = currentUser.phone || '';
    if (editLocation) editLocation.value = currentUser.location || '';
}

/**
 * Cancel profile edit
 */
export function cancelProfileEdit() {
    document.getElementById('profile-edit-mode').style.display = 'none';
    document.getElementById('profile-view-mode').style.display = 'block';
    
    // Reset form
    const form = document.getElementById('profile-edit-form');
    if (form) form.reset();
    
    // Reset avatar preview
    const avatarPreview = document.getElementById('avatar-preview');
    const currentUser = getCurrentUser();
    if (avatarPreview && currentUser) {
        avatarPreview.src = currentUser.avatar || '/frontend/images/default-avatar.svg';
    }
}

/**
 * Save profile changes
 */
export async function saveProfileChanges(showNotification) {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    const editName = document.getElementById('edit-name');
    const editEmail = document.getElementById('edit-email');
    const editPhone = document.getElementById('edit-phone');
    const editLocation = document.getElementById('edit-location');
    const editBio = document.getElementById('edit-bio');
    
    try {
        showNotification('Đang cập nhật thông tin...', 'info');
        
        // Upload avatar first if there's a pending file
        let avatarUrl = null;
        if (window.pendingAvatarFile) {
            avatarUrl = await uploadAvatar(window.pendingAvatarFile);
            if (!avatarUrl) {
                showNotification('Lỗi upload avatar', 'error');
                return;
            }
        }
        
        // Prepare user data
        const userData = {
            name: editName?.value || '',
            phone: editPhone?.value || '',
            location: editLocation?.value || '',
            bio: editBio?.value || '',
            address: document.getElementById('edit-address')?.value || '',
            business_name: document.getElementById('edit-business-name')?.value || ''
        };
        
        // Update user profile
        const result = await updateUserProfile(currentUser.id, userData);
        
        // Update current user data
        const updatedUser = { ...currentUser, ...result.user };
        if (avatarUrl) {
            updatedUser.avatar_url = avatarUrl;
        }
        updateCurrentUser(updatedUser);
        
        // Update UI
        displayUserProfile(updatedUser);
        
        // Hide edit mode
        document.getElementById('profile-edit-mode').style.display = 'none';
        document.getElementById('profile-view-mode').style.display = 'block';
        
        showNotification('Cập nhật thông tin thành công!', 'success');
    } catch (error) {
        console.error('Save profile error:', error);
        showNotification('Có lỗi khi cập nhật thông tin', 'error');
    }
}

/**
 * Trigger avatar upload
 */
export function triggerAvatarUpload() {
    const avatarInput = document.getElementById('avatar-input');
    if (avatarInput) {
        avatarInput.click();
    } else {
        console.error('❌ Avatar input not found');
    }
}

/**
 * Handle avatar selection
 * @param {Event} event - Change event
 */
export function handleAvatarChange(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
        alert('Vui lòng chọn file ảnh');
        return;
    }
    
    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
        alert('Kích thước ảnh không được vượt quá 5MB');
        return;
    }
    
    // Preview avatar
    const reader = new FileReader();
    reader.onload = (e) => {
        const avatarPreview = document.getElementById('avatar-preview');
        const currentAvatar = document.getElementById('current-avatar');
        
        if (avatarPreview) avatarPreview.src = e.target.result;
        if (currentAvatar) currentAvatar.src = e.target.result;
        
        // Show save button
        showAvatarSaveButton();
    };
    reader.readAsDataURL(file);
    
    // Store file for later upload
    window.pendingAvatarFile = file;
}

/**
 * Upload avatar immediately
 * @param {Function} showNotification - Notification function
 */
export async function uploadAvatarNow(showNotification) {
    if (!window.pendingAvatarFile) {
        showNotification('Không có ảnh nào được chọn', 'error');
        return;
    }
    
    try {
        showNotification('Đang tải ảnh lên...', 'info');
        
        const avatarUrl = await uploadAvatar(window.pendingAvatarFile);
        
        showNotification('Cập nhật avatar thành công!', 'success');
        
        // Update current user data
        const currentUser = getCurrentUser();
        currentUser.avatar_url = avatarUrl;
        updateCurrentUser(currentUser);
        
        // Update all avatar elements
        const avatarElements = document.querySelectorAll('#current-avatar, .user-avatar, #username-avatar');
        avatarElements.forEach(el => {
            if (el.tagName === 'IMG') {
                el.src = avatarUrl;
            }
        });
        
        // Remove save avatar button
        const saveBtn = document.getElementById('avatar-save-btn');
        if (saveBtn) {
            saveBtn.remove();
        }
        
        // Clear pending file
        window.pendingAvatarFile = null;
        
        // Update profile display
        displayUserProfile(currentUser);
    } catch (error) {
        console.error('Avatar upload error:', error);
        showNotification(error.message || 'Lỗi upload avatar', 'error');
    }
}

/**
 * Show avatar save button
 */
function showAvatarSaveButton() {
    // Remove existing button if any
    const existingBtn = document.getElementById('avatar-save-btn');
    if (existingBtn) {
        existingBtn.remove();
    }
    
    // Create save button
    const saveBtn = document.createElement('button');
    saveBtn.id = 'avatar-save-btn';
    saveBtn.className = 'btn btn-primary';
    saveBtn.innerHTML = '<i class="fas fa-save"></i> Lưu ảnh đại diện';
    saveBtn.style.marginTop = '10px';
    saveBtn.onclick = () => uploadAvatarNow(window.showNotification);
    
    // Insert button after avatar
    const avatarSection = document.querySelector('.avatar-section');
    if (avatarSection) {
        avatarSection.appendChild(saveBtn);
    }
}

/**
 * Toggle edit mode (called from HTML onclick)
 */
export function toggleEditMode() {
    enableProfileEdit();
}

/**
 * Setup profile UI listeners
 */
export function setupProfileListeners() {
    // Avatar input change
    const avatarInput = document.getElementById('avatar-input');
    if (avatarInput) {
        avatarInput.addEventListener('change', handleAvatarChange);
    }
    
    // Edit button
    const editBtn = document.getElementById('edit-profile-btn');
    if (editBtn) {
        editBtn.addEventListener('click', enableProfileEdit);
    }
    
    // Save button
    const saveBtn = document.getElementById('save-profile-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', () => {
            // showNotification will be passed from main app
            saveProfileChanges(window.showNotification);
        });
    }
    
    // Cancel button
    const cancelBtn = document.getElementById('cancel-profile-btn');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', cancelProfileEdit);
    }
}
