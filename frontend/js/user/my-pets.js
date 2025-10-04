/**
 * My Pets Module
 * Handles user's pet listings display and management
 */

import { getCurrentUser } from '../core/state.js';
import { formatPrice, formatAge, formatDate, getTypeLabel } from '../ui/formatters.js';
import { API_BASE } from '../core/config.js';

/**
 * Load user's pets
 */
export async function loadMyPets() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    try {
        const response = await fetch(`${API_BASE}/api/users/${currentUser.id}`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        if (response.ok) {
            const userData = await response.json();
            console.log('User data with pets:', userData);
            
            // Get pets from userData
            const myPets = userData.pets || [];
            displayMyPets(myPets);
        } else {
            throw new Error('Failed to fetch user pets');
        }
    } catch (error) {
        console.error('Load my pets error:', error);
        displayMyPets([]);
    }
}

/**
 * Display user's pets
 * @param {Array} pets - Array of pet objects
 */
export function displayMyPets(pets) {
    const petsContainer = document.getElementById('my-pets-list');
    if (!petsContainer) return;
    
    if (pets.length === 0) {
        petsContainer.innerHTML = '<p class="no-data">Bạn chưa đăng tin nào</p>';
        return;
    }
    
    petsContainer.innerHTML = pets.map(pet => createMyPetItem(pet)).join('');
}

/**
 * Create my pet item HTML
 * @param {Object} pet - Pet object
 * @returns {string} HTML string
 */
function createMyPetItem(pet) {
    return `
        <div class="my-pet-item">
            <div class="pet-image-container">
                ${getPrimaryImage(pet) ? 
                    `<img src="${getPrimaryImage(pet)}" alt="${pet.name}" 
                          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                     <div style="display: none;" class="pet-placeholder">
                        <i class="fas fa-${getTypeIcon(pet.type)}"></i>
                     </div>` :
                    `<div class="pet-placeholder">
                        <i class="fas fa-${getTypeIcon(pet.type)}"></i>
                     </div>`
                }
            </div>
            <div class="pet-info">
                <h4>${pet.name}</h4>
                <div class="pet-details-mini">
                    <span class="pet-type">${getTypeLabel(pet.type)}</span>
                    <span class="pet-age">${formatAge(pet.age_months || 0)}</span>
                </div>
                <p class="pet-price">${formatPrice(pet.price)}</p>
                <span class="status ${pet.status}">${getStatusText(pet.status)}</span>
                <small class="pet-date">Đăng: ${formatDate(pet.created_at)}</small>
            </div>
            <div class="pet-actions">
                <button class="btn btn-sm btn-primary" onclick="editPet(${pet.id})" title="Chỉnh sửa">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn btn-sm btn-danger" onclick="deletePet(${pet.id})" title="Xóa">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

/**
 * Get primary image from pet
 * @param {Object} pet - Pet object
 * @returns {string|null} Image URL or null
 */
function getPrimaryImage(pet) {
    if (!pet) return null;
    
    // Try image_url first (single image)
    if (pet.image_url) return pet.image_url;
    
    // Try images array
    if (pet.images && Array.isArray(pet.images) && pet.images.length > 0) {
        return pet.images[0];
    }
    
    return null;
}

/**
 * Get type icon
 * @param {string} type - Pet type
 * @returns {string} FontAwesome icon class
 */
function getTypeIcon(type) {
    const icons = {
        dog: 'dog',
        cat: 'cat',
        bird: 'dove',
        fish: 'fish',
        rabbit: 'rabbit-fast'
    };
    return icons[type] || 'paw';
}

/**
 * Get status text in Vietnamese
 * @param {string} status - Pet status
 * @returns {string} Status text
 */
function getStatusText(status) {
    const statusMap = {
        'available': 'Đang bán',
        'sold': 'Đã bán',
        'pending': 'Chờ duyệt',
        'reserved': 'Đã đặt cọc',
        'deleted': 'Đã xóa',
        'hidden': 'Đã ẩn'
    };
    return statusMap[status] || status;
}

/**
 * Edit pet
 * @param {number} petId - Pet ID
 */
export function editPet(petId) {
    // TODO: Implement edit functionality
    console.log('Edit pet:', petId);
    if (window.showNotification) {
        window.showNotification('Chức năng chỉnh sửa đang phát triển', 'info');
    }
}

/**
 * Delete pet
 * @param {number} petId - Pet ID
 */
export async function deletePet(petId) {
    if (!confirm('Bạn có chắc muốn xóa tin đăng này? Hành động này không thể hoàn tác.')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/pets/${petId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        if (response.ok) {
            if (window.showNotification) {
                window.showNotification('Đã xóa tin đăng thành công', 'success');
            }
            
            // Reload pets
            loadMyPets();
        } else {
            throw new Error('Delete failed');
        }
    } catch (error) {
        console.error('Delete pet error:', error);
        if (window.showNotification) {
            window.showNotification('Có lỗi khi xóa tin đăng', 'error');
        }
    }
}

/**
 * Show my pets modal
 */
export function showMyPets() {
    const currentUser = getCurrentUser();
    if (!currentUser) {
        if (window.showLoginModal) {
            window.showLoginModal();
        }
        return;
    }
    
    if (window.showModal) {
        window.showModal('my-pets-modal');
    }
    loadMyPets();
}
