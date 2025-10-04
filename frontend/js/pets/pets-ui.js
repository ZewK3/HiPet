/**
 * Pets UI Module
 * Handles pet display, rendering, and UI interactions
 */

import { formatPrice, formatAge, getCategoryLabel, getTypeIcon, truncateText, getPetStatusBadges } from '../ui/formatters.js';
import { apiCache } from '../core/cache.js';

// Image cache for pet images
const imageCache = new Map();

/**
 * Get primary image from pet object
 * @param {object} pet
 * @returns {string|null}
 */
export function getPrimaryImage(pet) {
    // First try to get primary image from images array
    if (pet.images && pet.images.length > 0) {
        const primaryImage = pet.images.find(img => img.is_primary === 1 || img.is_primary === true);
        if (primaryImage) return primaryImage.url || primaryImage.image_url;
        // If no primary, use first image
        return pet.images[0].url || pet.images[0].image_url;
    }
    // Fallback to old primary_image field for backward compatibility
    return pet.primary_image || pet.image || pet.imageUrl || null;
}

/**
 * Create fallback icon for pet type
 * @param {string} petType
 * @returns {string}
 */
export function createFallbackIcon(petType) {
    const iconClass = getTypeIcon(petType);
    
    // Create SVG-based fallback images for different pet types
    const svgImages = {
        dog: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="dogGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" style="stop-color:%23ffb6c1;stop-opacity:1"/><stop offset="100%" style="stop-color:%23f8bbd9;stop-opacity:1"/></linearGradient></defs><rect width="300" height="200" fill="url(%23dogGrad)" rx="8"/><text x="150" y="60" text-anchor="middle" font-family="Arial" font-size="48" fill="white">🐕</text><text x="150" y="120" text-anchor="middle" font-family="Arial" font-size="16" font-weight="bold" fill="white">Chó cưng</text><text x="150" y="140" text-anchor="middle" font-family="Arial" font-size="12" fill="white">Đang tải hình ảnh...</text></svg>',
        cat: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="catGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" style="stop-color:%23ffc0cb;stop-opacity:1"/><stop offset="100%" style="stop-color:%23ffb6c1;stop-opacity:1"/></linearGradient></defs><rect width="300" height="200" fill="url(%23catGrad)" rx="8"/><text x="150" y="60" text-anchor="middle" font-family="Arial" font-size="48" fill="white">🐱</text><text x="150" y="120" text-anchor="middle" font-family="Arial" font-size="16" font-weight="bold" fill="white">Mèo cưng</text><text x="150" y="140" text-anchor="middle" font-family="Arial" font-size="12" fill="white">Đang tải hình ảnh...</text></svg>',
        bird: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><defs><linearGradient id="birdGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" style="stop-color:%23fce4ec;stop-opacity:1"/><stop offset="100%" style="stop-color:%23f8bbd9;stop-opacity:1"/></linearGradient></defs><rect width="300" height="200" fill="url(%23birdGrad)" rx="8"/><text x="150" y="60" text-anchor="middle" font-family="Arial" font-size="48" fill="white">🐦</text><text x="150" y="120" text-anchor="middle" font-family="Arial" font-size="16" font-weight="bold" fill="white">Chim cưng</text><text x="150" y="140" text-anchor="middle" font-family="Arial" font-size="12" fill="white">Đang tải hình ảnh...</text></svg>'
    };
    
    const fallbackImageUrl = svgImages[petType] || svgImages.dog;
    
    return `
        <img src="${fallbackImageUrl}" alt="${petType} placeholder" 
             style="width: 100%; height: 100%; object-fit: cover; border-radius: 8px;">
    `;
}

/**
 * Create optimized pet image element with caching
 * @param {object} pet
 * @returns {string}
 */
export function createOptimizedPetImage(pet) {
    const imageKey = `pet-${pet.id}-image`;
    
    // Check if we have a cached result for this pet's image
    if (imageCache.has(imageKey)) {
        return imageCache.get(imageKey);
    }
    
    let imageHTML;
    
    // Check for image URL in multiple possible properties
    const imageUrl = getPrimaryImage(pet);
    
    if (imageUrl && imageUrl.trim()) {
        // Check if we've already validated this image URL
        const imageStatus = apiCache.getImageStatus(imageUrl);
        
        if (imageStatus === false) {
            // We know this image fails, show icon directly
            imageHTML = createFallbackIcon(pet.type);
        } else {
            // Pet has an image - create img element with fallback
            imageHTML = `
                <img src="${imageUrl}" alt="${pet.name}" 
                     style="width: 100%; height: 100%; object-fit: cover;"
                     onload="window.apiCache?.cacheImageStatus('${imageUrl}', true)"
                     onerror="window.apiCache?.cacheImageStatus('${imageUrl}', false); this.style.display='none'; this.nextElementSibling.style.display='block';">
                <div style="display: none;">
                    ${createFallbackIcon(pet.type)}
                </div>`;
        }
    } else {
        // No image - show icon directly
        imageHTML = createFallbackIcon(pet.type);
    }
    
    // Cache the result
    imageCache.set(imageKey, imageHTML);
    return imageHTML;
}

/**
 * Display pets in the pet list
 * @param {Array} petsToShow
 * @param {string} containerId - ID of container element
 */
export function displayPets(petsToShow, containerId = 'pet-list') {
    const petList = document.getElementById(containerId);
    if (!petList) {
        console.error(`Container ${containerId} not found`);
        return;
    }
    
    petList.innerHTML = '';
    
    if (!Array.isArray(petsToShow) || petsToShow.length === 0) {
        showEmptyPetsState(petList);
        return;
    }
    
    petsToShow.forEach(pet => {
        const petItem = createPetItem(pet);
        petList.appendChild(petItem);
    });
}

/**
 * Create a single pet item card
 * @param {object} pet
 * @returns {HTMLElement}
 */
export function createPetItem(pet) {
    const petDiv = document.createElement('div');
    petDiv.className = 'pet-item';
    petDiv.setAttribute('data-pet-id', pet.id);
    
    // Add click handler for pet details
    petDiv.style.cursor = 'pointer';
    petDiv.addEventListener('click', (e) => {
        // Don't trigger if clicking on buttons
        if (e.target.closest('button')) {
            return;
        }
        // Call global function or emit event
        if (typeof window.showPetDetails === 'function') {
            window.showPetDetails(pet.id);
        }
    });
    
    // Create optimized image element with proper fallback
    const imageElement = createOptimizedPetImage(pet);
    
    petDiv.innerHTML = `
        <div class="pet-image">
            ${imageElement}
            <div class="pet-overlay">
                <button class="favorite-btn ${pet.is_favorited ? 'favorited' : ''}" 
                        onclick="event.stopPropagation(); window.toggleFavorite?.(${pet.id})" 
                        title="Yêu thích">
                    <i class="fas fa-heart"></i>
                </button>
                <div class="pet-badges">
                    ${getPetStatusBadges(pet)}
                </div>
                <div class="pet-stats">
                    <div class="stat-item">
                        <i class="fas fa-eye"></i>
                        <span>${pet.view_count || 0}</span>
                    </div>
                    <div class="stat-item">
                        <i class="fas fa-heart"></i>
                        <span>${pet.favorite_count || 0}</span>
                    </div>
                </div>
            </div>
        </div>
        <div class="pet-info">
            <div class="pet-header-section">
                <div class="pet-title-row">
                    <h3 class="pet-name" title="${pet.name}">${pet.name}</h3>
                    <div class="pet-status-badge ${pet.is_featured ? 'featured' : ''} ${pet.is_urgent ? 'urgent' : ''}">
                        ${pet.is_featured ? '<i class="fas fa-star"></i>' : ''}
                        ${pet.is_urgent ? '<i class="fas fa-bolt"></i>' : ''}
                    </div>
                </div>
                <div class="pet-price-section">
                    <div class="price-main">${formatPrice(pet.price)}</div>
                    ${pet.original_price && pet.original_price > pet.price ? 
                        `<div class="price-original">${formatPrice(pet.original_price)}</div>
                         <div class="discount-tag">-${Math.round((1 - pet.price / pet.original_price) * 100)}%</div>` : ''
                    }
                </div>
            </div>
            
            <div class="pet-details-section">
                <div class="pet-attributes">
                    <div class="attribute-item">
                        <i class="fas fa-paw attribute-icon"></i>
                        <span class="attribute-value">${getCategoryLabel(pet.species || pet.breed)}</span>
                    </div>
                    <div class="attribute-item">
                        <i class="fas fa-birthday-cake attribute-icon"></i>
                        <span class="attribute-value">${formatAge(pet.age_months)}</span>
                    </div>
                    <div class="attribute-item">
                        <i class="fas fa-venus-mars attribute-icon"></i>
                        <span class="attribute-value">${pet.gender === 'male' ? 'Đực' : pet.gender === 'female' ? 'Cái' : 'Chưa rõ'}</span>
                    </div>
                </div>
            </div>
            
            <div class="pet-summary-section">
                <div class="pet-description">
                    ${pet.description ? truncateText(pet.description, 80) : 'Chưa có mô tả chi tiết'}
                </div>
                <div class="pet-meta-row">
                    <div class="pet-seller">
                        <i class="fas fa-user"></i> 
                        <span>${pet.seller || pet.seller_name || 'Chưa cập nhật'}</span>
                    </div>
                    <div class="pet-location">
                        <i class="fas fa-map-marker-alt"></i> 
                        <span>${pet.location || 'Việt Nam'}</span>
                    </div>
                </div>
            </div>
            <div class="pet-actions-row">
                <button class="btn-action btn-buy" onclick="event.stopPropagation(); window.buyPet?.(${pet.id})">
                    <i class="fas fa-shopping-bag"></i> 
                    <span>Mua ngay</span>
                </button>
                <button class="btn-action btn-cart" onclick="event.stopPropagation(); window.addToCart?.(${pet.id})">
                    <i class="fas fa-cart-plus"></i>
                    <span>Giỏ hàng</span>
                </button>
                <button class="btn btn-outline btn-message" onclick="event.stopPropagation(); window.contactSeller?.(${pet.id})" title="Nhắn tin">
                    <i class="fas fa-comment"></i>
                </button>
            </div>
        </div>
    `;
    return petDiv;
}

/**
 * Show empty state when no pets available
 * @param {HTMLElement} container
 */
export function showEmptyPetsState(container) {
    if (!container) {
        container = document.getElementById('pet-list');
    }
    
    if (container) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">
                    <i class="fas fa-paw"></i>
                </div>
                <h3>Chưa có thú cưng nào</h3>
                <p>Hiện tại chưa có thú cưng nào được đăng bán. Hãy quay lại sau nhé!</p>
                <button class="btn btn-primary" onclick="window.showModal?.('sell-pet-modal')">
                    <i class="fas fa-plus"></i> Đăng bán thú cưng
                </button>
            </div>
        `;
    }
}

/**
 * Show error state when API fails
 * @param {HTMLElement} container
 */
export function showPetsError(container) {
    if (!container) {
        container = document.getElementById('pet-list');
    }
    
    if (container) {
        container.innerHTML = `
            <div class="error-state">
                <div class="error-icon">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
                <h3>Không thể tải dữ liệu</h3>
                <p>Có lỗi xảy ra khi tải danh sách thú cưng. Vui lòng thử lại.</p>
                <button class="btn btn-primary" onclick="window.fetchPets?.()">
                    <i class="fas fa-refresh"></i> Thử lại
                </button>
            </div>
        `;
    }
}

/**
 * Update cart count badge
 */
export function updateCartCount() {
    const cart = JSON.parse(localStorage.getItem('petCart') || '[]');
    const cartBadge = document.getElementById('cart-count');
    if (cartBadge) {
        cartBadge.textContent = cart.length;
        cartBadge.style.display = cart.length > 0 ? 'block' : 'none';
    }
}

/**
 * Create user avatar HTML
 * @param {object} user
 * @param {string} size
 * @returns {string}
 */
export function createUserAvatar(user, size = '40px') {
    if (user && (user.avatar_url || user.avatar)) {
        return `
            <img src="${user.avatar_url || user.avatar}" alt="${user.name || 'User'}" 
                 style="width: ${size}; height: ${size}; border-radius: 50%; object-fit: cover;"
                 onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div style="display: none; width: ${size}; height: ${size}; border-radius: 50%; background: linear-gradient(45deg, #f8bbd9, #ffc0cb); align-items: center; justify-content: center; color: white;">
                <i class="fas fa-user"></i>
            </div>`;
    } else {
        return `
            <div style="width: ${size}; height: ${size}; border-radius: 50%; background: linear-gradient(45deg, #f8bbd9, #ffc0cb); display: flex; align-items: center; justify-content: center; color: white;">
                <i class="fas fa-user"></i>
            </div>`;
    }
}

/**
 * Clear image cache
 */
export function clearImageCache() {
    imageCache.clear();
}

/**
 * Get pet status label
 * @param {string} status
 * @returns {string}
 */
function getPetStatusLabel(status) {
    const labels = {
        'available': 'Có sẵn',
        'sold': 'Đã bán',
        'pending': 'Đang duyệt',
        'rejected': 'Bị từ chối'
    };
    return labels[status] || 'Có sẵn';
}
