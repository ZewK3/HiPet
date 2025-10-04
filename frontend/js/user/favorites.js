/**
 * Favorites Module
 * Handles user favorites/wishlist functionality
 */

import { API_BASE } from '../core/config.js';
import { getCurrentUser } from '../core/state.js';
import { createPetItem } from '../pets/pets-ui.js';

/**
 * Load user favorites
 */
export async function loadFavorites() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    try {
        if (window.showLoading) {
            window.showLoading(true);
        }
        
        const response = await fetch(`${API_BASE}/api/favorites`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            displayFavorites(data.favorites || []);
        } else {
            if (window.showNotification) {
                window.showNotification('Không thể tải danh sách yêu thích', 'error');
            }
        }
    } catch (error) {
        console.error('Load favorites error:', error);
        if (window.showNotification) {
            window.showNotification('Có lỗi khi tải danh sách yêu thích', 'error');
        }
    } finally {
        if (window.showLoading) {
            window.showLoading(false);
        }
    }
}

/**
 * Display favorites
 * @param {Array} favorites - Array of favorite pets
 */
export function displayFavorites(favorites) {
    const container = document.getElementById('favorites-container');
    if (!container) return;
    
    if (favorites.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-heart" style="font-size: 3rem; color: #ddd; margin-bottom: 1rem;"></i>
                <p>Chưa có thú cưng nào trong danh sách yêu thích</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = favorites.map(favorite => createPetItem(favorite)).join('');
}

/**
 * Toggle favorite status for a pet
 * @param {number} petId - Pet ID
 * @returns {Promise<boolean>} Success status
 */
export async function toggleFavorite(petId) {
    const currentUser = getCurrentUser();
    if (!currentUser) {
        if (window.showLoginModal) {
            window.showLoginModal();
        }
        return false;
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/favorites/${petId}`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        if (response.ok) {
            const result = await response.json();
            
            // Update UI
            updateFavoriteButton(petId, result.isFavorite);
            
            if (window.showNotification) {
                const message = result.isFavorite ? 
                    'Đã thêm vào yêu thích' : 
                    'Đã xóa khỏi yêu thích';
                window.showNotification(message, 'success');
            }
            
            return result.isFavorite;
        } else {
            throw new Error('Toggle favorite failed');
        }
    } catch (error) {
        console.error('Toggle favorite error:', error);
        if (window.showNotification) {
            window.showNotification('Có lỗi khi cập nhật yêu thích', 'error');
        }
        return false;
    }
}

/**
 * Update favorite button UI
 * @param {number} petId - Pet ID
 * @param {boolean} isFavorite - Favorite status
 */
function updateFavoriteButton(petId, isFavorite) {
    const buttons = document.querySelectorAll(`[data-pet-id="${petId}"] .favorite-btn`);
    buttons.forEach(btn => {
        if (isFavorite) {
            btn.classList.add('active');
            btn.innerHTML = '<i class="fas fa-heart"></i>';
        } else {
            btn.classList.remove('active');
            btn.innerHTML = '<i class="far fa-heart"></i>';
        }
    });
}

/**
 * Show favorites modal
 */
export function showFavorites() {
    const currentUser = getCurrentUser();
    if (!currentUser) {
        if (window.showLoginModal) {
            window.showLoginModal();
        }
        return;
    }
    
    if (window.showModal) {
        window.showModal('favorites-modal');
    }
    loadFavorites();
}

/**
 * Load cart items
 */
export async function loadCart() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    try {
        if (window.showLoading) {
            window.showLoading(true);
        }
        
        const cartItems = JSON.parse(localStorage.getItem('petCart') || '[]');
        displayCart(cartItems);
    } catch (error) {
        console.error('Load cart error:', error);
        if (window.showNotification) {
            window.showNotification('Có lỗi khi tải giỏ hàng', 'error');
        }
    } finally {
        if (window.showLoading) {
            window.showLoading(false);
        }
    }
}

/**
 * Display cart items
 * @param {Array} cartItems - Array of cart items
 */
export function displayCart(cartItems) {
    const container = document.getElementById('cart-container');
    if (!container) return;
    
    if (cartItems.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-shopping-cart" style="font-size: 3rem; color: #ddd; margin-bottom: 1rem;"></i>
                <p>Giỏ hàng trống</p>
            </div>
        `;
        updateCartTotal(0);
        return;
    }
    
    container.innerHTML = cartItems.map(item => createCartItem(item)).join('');
    
    // Calculate and update total
    const total = cartItems.reduce((sum, item) => sum + (item.price || 0), 0);
    updateCartTotal(total);
}

/**
 * Create cart item HTML
 * @param {Object} item - Cart item
 * @returns {string} HTML string
 */
function createCartItem(item) {
    const imageUrl = getPrimaryImage(item) || 'https://via.placeholder.com/80/ff69b4/ffffff?text=🐾';
    
    return `
        <div class="cart-item">
            <img src="${imageUrl}" alt="${item.name}">
            <div class="cart-item-info">
                <h5>${item.name}</h5>
                <p class="price">${formatPrice(item.price)}</p>
            </div>
            <div class="cart-item-actions">
                <button onclick="removeFromCart(${item.id})" class="btn-remove">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

/**
 * Get primary image from item
 * @param {Object} item - Item object
 * @returns {string|null} Image URL
 */
function getPrimaryImage(item) {
    if (!item) return null;
    if (item.image_url) return item.image_url;
    if (item.images && Array.isArray(item.images) && item.images.length > 0) {
        return item.images[0];
    }
    return null;
}

/**
 * Format price
 * @param {number} price - Price
 * @returns {string} Formatted price
 */
function formatPrice(price) {
    if (!price) return '0đ';
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
    }).format(price);
}

/**
 * Update cart total
 * @param {number} total - Total amount
 */
function updateCartTotal(total) {
    const cartTotalElement = document.getElementById('cart-total');
    if (cartTotalElement) {
        cartTotalElement.textContent = formatPrice(total);
    }
}

/**
 * Remove item from cart
 * @param {number} petId - Pet ID
 */
export function removeFromCart(petId) {
    const cart = JSON.parse(localStorage.getItem('petCart') || '[]');
    const updatedCart = cart.filter(item => item.id !== petId);
    localStorage.setItem('petCart', JSON.stringify(updatedCart));
    
    // Reload cart display
    loadCart();
    
    // Update cart count
    if (window.updateCartCount) {
        window.updateCartCount();
    }
    
    if (window.showNotification) {
        window.showNotification('Đã xóa khỏi giỏ hàng', 'success');
    }
}

/**
 * Update cart count badge
 */
export function updateCartCount() {
    const cart = JSON.parse(localStorage.getItem('petCart') || '[]');
    const cartCount = document.querySelector('.cart-count');
    if (cartCount) {
        cartCount.textContent = cart.length;
        cartCount.style.display = cart.length > 0 ? 'block' : 'none';
    }
}

/**
 * Show cart modal
 */
export function showCart() {
    const currentUser = getCurrentUser();
    if (!currentUser) {
        if (window.showLoginModal) {
            window.showLoginModal();
        }
        return;
    }
    
    if (window.showModal) {
        window.showModal('cart-modal');
    }
    loadCart();
}

/**
 * Proceed to checkout
 */
export function proceedToCheckout() {
    const cart = JSON.parse(localStorage.getItem('petCart') || '[]');
    
    if (cart.length === 0) {
        if (window.showNotification) {
            window.showNotification('Giỏ hàng trống', 'warning');
        }
        return;
    }
    
    // For now, show a development message
    if (window.showNotification) {
        window.showNotification('Tính năng thanh toán đang được phát triển', 'info');
    }
}
