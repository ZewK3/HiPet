/**
 * Pets Details Module
 * Handles pet detail modal display and interactions
 */

import { fetchPetById } from './pets-api.js';
import { formatPrice, formatAge, getCategoryLabel, getHealthStatusLabel } from '../ui/formatters.js';
import { getPrimaryImage, createFallbackIcon } from './pets-ui.js';
import { apiCache } from '../core/cache.js';
import { API_BASE } from '../core/config.js';

// Forward declare functions that will be imported from other modules
let showLoading, showNotification, showLoginModal;
let currentUser, pets;

/**
 * Initialize dependencies from other modules
 */
export function initPetsDetails(dependencies) {
    ({ 
        showLoading, 
        showNotification,
        showLoginModal,
        currentUser,
        pets
    } = dependencies);
}

/**
 * Show pet details modal
 * @param {number|string} petId
 */
export async function showPetDetails(petId) {
    try {
        if (showLoading) showLoading(true);
        
        // First try to find pet in the global pets array (most efficient)
        let pet = pets?.find(p => p.id == petId);
        
        if (!pet) {
            // If not found in global array, try the cache
            pet = apiCache.getPet(petId);
        }
        
        if (!pet) {
            // Only make API call as last resort
            pet = await fetchPetById(petId);
        }

        if (!pet || !pet.id) {
            throw new Error('Pet not found');
        }

        // Create and show pet details modal
        createPetDetailsModal(pet);
        
        // Update view count (don't wait for this)
        updatePetViewCount(petId).catch(console.error);
        
    } catch (error) {
        console.error('Error loading pet details:', error);
        if (showNotification) {
            showNotification('Không thể tải thông tin thú cưng', 'error');
        }
    } finally {
        if (showLoading) showLoading(false);
    }
}

/**
 * Create pet details modal
 * @param {object} pet
 */
function createPetDetailsModal(pet) {
    console.log('Creating pet details modal for:', pet.id, pet.name);
    
    // Remove existing modal if any
    const existingModal = document.getElementById('pet-details-modal');
    if (existingModal) {
        existingModal.remove();
    }

    const modal = document.createElement('div');
    modal.id = 'pet-details-modal';
    modal.className = 'modal show pet-modal-overlay';
    
    modal.innerHTML = `
        <div class="pet-modal-container">
            <div class="pet-modal-header">
                <div class="pet-modal-title">
                    <h1 class="pet-name">${pet.name}</h1>
                    <div class="pet-badges-container">
                        ${pet.is_featured ? '<span class="badge-pro featured">⭐ Nổi bật</span>' : ''}
                        ${pet.is_urgent ? '<span class="badge-pro urgent">🔥 Cần bán gấp</span>' : ''}
                        <span class="badge-pro status available">${getPetStatusLabel(pet.status) || 'Có sẵn'}</span>
                    </div>
                </div>
                <button class="modal-close-btn" onclick="window.closePetDetailsModal?.()" title="Đóng">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            
            <div class="pet-modal-body">
                <div class="pet-modal-layout">
                    <div class="pet-gallery-section">
                        ${createGallerySection(pet)}
                    </div>
                    
                    <div class="pet-info-section">
                        ${createInfoSection(pet)}
                    </div>
                </div>
                
                <div class="pet-description-section">
                    <h3>📝 Mô tả chi tiết</h3>
                    <div class="description-content">
                        ${pet.description || 'Chưa có mô tả chi tiết về thú cưng này.'}
                    </div>
                </div>
                
                <div class="pet-seller-section">
                    ${createSellerSection(pet)}
                </div>
            </div>
            
            <div class="pet-modal-footer">
                ${createFooterActions(pet)}
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    document.body.classList.add('modal-open');
    
    // Setup thumbnails if there are multiple images
    if (pet.images && pet.images.length > 1) {
        setupImageGallery(pet.images);
    }
    
    // Add click outside to close
    modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.classList.contains('pet-modal-overlay')) {
            closePetDetailsModal();
        }
    });
}

/**
 * Create gallery section HTML
 * @param {object} pet
 * @returns {string}
 */
function createGallerySection(pet) {
    const imageUrl = getPrimaryImage(pet) || 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==';
    
    return `
        <div class="main-image-container">
            <div class="main-pet-image">
                <img id="main-pet-image" src="${imageUrl}" 
                     alt="${pet.name}" style="width: 100%; height: 100%; object-fit: cover;"
                     onload="this.style.display='block'; this.nextElementSibling.style.display='none';"
                     onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                <div style="display: none; width: 100%; height: 100%; align-items: center; justify-content: center; background: #f8f9fa;">
                    ${createFallbackIcon(pet.type)}
                </div>
            </div>
            <div class="image-action-overlay">
                <button class="action-btn favorite-btn ${pet.is_favorited ? 'favorited' : ''}" 
                        onclick="window.toggleFavorite?.(${pet.id})" title="Yêu thích">
                    <i class="fas fa-heart"></i>
                </button>
                <button class="action-btn share-btn" onclick="window.sharePet?.(${pet.id})" title="Chia sẻ">
                    <i class="fas fa-share-alt"></i>
                </button>
            </div>
        </div>
        ${pet.images && pet.images.length > 1 ? '<div class="pet-thumbnails-gallery" id="pet-thumbnails"></div>' : ''}
    `;
}

/**
 * Create info section HTML
 * @param {object} pet
 * @returns {string}
 */
function createInfoSection(pet) {
    return `
        <div class="price-section-pro">
            <div class="price-main">
                <span class="current-price">${formatPrice(pet.price)}</span>
                ${pet.original_price && pet.original_price > pet.price ? 
                    `<span class="original-price">${formatPrice(pet.original_price)}</span>
                     <span class="discount-badge">-${Math.round((1 - pet.price / pet.original_price) * 100)}%</span>` : ''
                }
            </div>
            <div class="price-note">Giá đã bao gồm các chi phí cơ bản</div>
        </div>
        
        <div class="pet-quick-info">
            <div class="info-card">
                <div class="info-icon"><i class="fas fa-paw"></i></div>
                <div class="info-content">
                    <span class="info-label">Loại</span>
                    <span class="info-value">${getCategoryLabel(pet.species || pet.breed)}</span>
                </div>
            </div>
            <div class="info-card">
                <div class="info-icon"><i class="fas fa-birthday-cake"></i></div>
                <div class="info-content">
                    <span class="info-label">Tuổi</span>
                    <span class="info-value">${formatAge(pet.age_months)}</span>
                </div>
            </div>
            <div class="info-card">
                <div class="info-icon"><i class="fas fa-venus-mars"></i></div>
                <div class="info-content">
                    <span class="info-label">Giới tính</span>
                    <span class="info-value">${pet.gender === 'male' ? '♂️ Đực' : pet.gender === 'female' ? '♀️ Cái' : '❓ Chưa rõ'}</span>
                </div>
            </div>
            <div class="info-card">
                <div class="info-icon"><i class="fas fa-map-marker-alt"></i></div>
                <div class="info-content">
                    <span class="info-label">Địa điểm</span>
                    <span class="info-value">${pet.location || 'Việt Nam'}</span>
                </div>
            </div>
        </div>
        
        <div class="pet-health-info">
            <h4>🏥 Thông tin sức khỏe</h4>
            <div class="health-items">
                <div class="health-item">
                    <i class="fas fa-syringe"></i>
                    <span>Tiêm phòng: ${pet.vaccination_status || 'Chưa rõ'}</span>
                </div>
                <div class="health-item">
                    <i class="fas fa-file-medical"></i>
                    <span>Giấy tờ: ${pet.health_certificate ? 'Có đầy đủ' : 'Chưa có'}</span>
                </div>
                <div class="health-item">
                    <i class="fas fa-heartbeat"></i>
                    <span>Sức khỏe: ${getHealthStatusLabel(pet.health_status)}</span>
                </div>
            </div>
        </div>
    `;
}

/**
 * Create seller section HTML
 * @param {object} pet
 * @returns {string}
 */
function createSellerSection(pet) {
    return `
        <h3>👤 Người bán</h3>
        <div class="seller-info-card">
            <div class="seller-avatar">
                <i class="fas fa-user-circle"></i>
            </div>
            <div class="seller-details">
                <h4>${pet.seller || pet.seller_name || 'Người bán'}</h4>
                <div class="seller-stats">
                    <span><i class="fas fa-star"></i> ${pet.seller_rating || 'Chưa có đánh giá'}</span>
                    <span><i class="fas fa-box"></i> ${pet.seller_total_pets || 0} tin đăng</span>
                </div>
            </div>
            <button class="btn btn-primary" onclick="window.contactSeller?.(${pet.id})">
                <i class="fas fa-comment"></i> Nhắn tin
            </button>
        </div>
    `;
}

/**
 * Create footer actions HTML
 * @param {object} pet
 * @returns {string}
 */
function createFooterActions(pet) {
    return `
        <div class="modal-actions">
            <button class="btn btn-outline" onclick="window.addToCart?.(${pet.id})">
                <i class="fas fa-cart-plus"></i>
                Thêm vào giỏ
            </button>
            <button class="btn btn-primary btn-large" onclick="window.buyPet?.(${pet.id})">
                <i class="fas fa-shopping-bag"></i>
                Mua ngay - ${formatPrice(pet.price)}
            </button>
        </div>
    `;
}

/**
 * Setup image gallery with thumbnails
 * @param {Array} images
 */
function setupImageGallery(images) {
    const thumbnailsContainer = document.getElementById('pet-thumbnails');
    if (!thumbnailsContainer || !images || images.length <= 1) return;
    
    thumbnailsContainer.innerHTML = images.map((img, index) => `
        <div class="thumbnail ${index === 0 ? 'active' : ''}" data-index="${index}">
            <img src="${img.url || img.image_url}" alt="Thumbnail ${index + 1}">
        </div>
    `).join('');
    
    // Add click handlers to thumbnails
    thumbnailsContainer.querySelectorAll('.thumbnail').forEach((thumb, index) => {
        thumb.addEventListener('click', () => {
            changeMainImage(index, images);
        });
    });
}

/**
 * Change main image in gallery
 * @param {number} index
 * @param {Array} images
 */
function changeMainImage(index, images) {
    const mainImage = document.getElementById('main-pet-image');
    if (mainImage && images[index]) {
        mainImage.src = images[index].url || images[index].image_url;
    }
    
    // Update active thumbnail
    document.querySelectorAll('.thumbnail').forEach((thumb, i) => {
        thumb.classList.toggle('active', i === index);
    });
}

/**
 * Close pet details modal
 */
export function closePetDetailsModal() {
    const modal = document.getElementById('pet-details-modal');
    if (modal) {
        modal.remove();
        document.body.style.overflow = '';
        document.body.classList.remove('modal-open');
    }
}

/**
 * Update pet view count
 * @param {number|string} petId
 */
async function updatePetViewCount(petId) {
    try {
        await fetch(`${API_BASE}/api/pets/${petId}/view`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });
    } catch (error) {
        console.error('Error updating view count:', error);
    }
}

/**
 * Buy pet action
 * @param {number|string} petId
 */
export function buyPet(petId) {
    if (!currentUser) {
        if (showLoginModal) showLoginModal();
        return;
    }
    
    // Get pet from current pets array
    let pet = pets?.find(p => p.id === petId);
    
    if (!pet) {
        if (showNotification) {
            showNotification('Không tìm thấy thông tin thú cưng!', 'error');
        }
        return;
    }
    
    // Check if user is trying to buy their own pet
    if (pet.seller_id === currentUser.id) {
        if (showNotification) {
            showNotification('Bạn không thể mua thú cưng của chính mình!', 'warning');
        }
        return;
    }
    
    // Show confirmation dialog
    const confirmed = confirm(`Bạn có chắc muốn mua ${pet.name} với giá ${formatPrice(pet.price)}?`);
    if (confirmed) {
        if (showNotification) {
            showNotification(`Đang xử lý đơn hàng cho ${pet.name}...`, 'info');
            setTimeout(() => {
                showNotification('Đặt hàng thành công! Người bán sẽ liên hệ với bạn sớm.', 'success');
            }, 2000);
        }
    }
}

/**
 * Add pet to cart
 * @param {number|string} petId
 */
export function addToCart(petId) {
    if (!currentUser) {
        if (showLoginModal) showLoginModal();
        return;
    }
    
    // Get pet from current pets array
    let pet = pets?.find(p => p.id === petId);
    
    if (!pet) {
        if (showNotification) {
            showNotification('Không tìm thấy thông tin thú cưng!', 'error');
        }
        return;
    }
    
    // Check if user is trying to add their own pet to cart
    if (pet.seller_id === currentUser.id) {
        if (showNotification) {
            showNotification('Bạn không thể thêm thú cưng của chính mình vào giỏ hàng!', 'warning');
        }
        return;
    }
    
    // Add to cart (would store in localStorage or send to server)
    let cart = JSON.parse(localStorage.getItem('petCart') || '[]');
    const existingItem = cart.find(item => item.id === petId);
    
    if (existingItem) {
        if (showNotification) {
            showNotification(`${pet.name} đã có trong giỏ hàng!`, 'warning');
        }
    } else {
        cart.push({
            id: pet.id,
            name: pet.name,
            price: pet.price,
            image: getPrimaryImage(pet),
            addedAt: new Date().toISOString()
        });
        localStorage.setItem('petCart', JSON.stringify(cart));
        if (showNotification) {
            showNotification(`Đã thêm ${pet.name} vào giỏ hàng!`, 'success');
        }
        // Update cart count if function exists
        if (typeof window.updateCartCount === 'function') {
            window.updateCartCount();
        }
    }
}

/**
 * Contact seller
 * @param {number|string} petId
 */
export function contactSeller(petId) {
    if (!currentUser) {
        if (showLoginModal) showLoginModal();
        return;
    }
    
    if (showNotification) {
        showNotification('Tính năng nhắn tin đang được phát triển', 'info');
    }
}

/**
 * Share pet
 * @param {number|string} petId
 */
export function sharePet(petId) {
    const shareUrl = `${window.location.origin}/pet/${petId}`;
    
    if (navigator.share) {
        navigator.share({
            title: 'Xem thú cưng này trên HiPet',
            url: shareUrl
        }).catch(console.error);
    } else {
        // Fallback: copy to clipboard
        navigator.clipboard.writeText(shareUrl).then(() => {
            if (showNotification) {
                showNotification('Đã copy link chia sẻ!', 'success');
            }
        }).catch(console.error);
    }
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
