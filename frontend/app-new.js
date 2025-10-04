/**
 * HiPet - Main Application Entry Point
 * Modular architecture with ES6 modules
 */

// ============================================
// CORE IMPORTS
// ============================================
import { API_BASE, CACHE_TIMEOUTS } from './js/core/config.js';
import { getCurrentUser, updateCurrentUser, clearUserState } from './js/core/state.js';
import { apiCache } from './js/core/cache.js';

// ============================================
// AUTH IMPORTS
// ============================================
import { 
    initAuth, 
    logout as authLogout,
    isLoggedIn 
} from './js/auth/auth-api.js';
import { 
    handleLogin, 
    handleRegister, 
    updateUIForLoggedInUser,
    updateUIForLoggedOutUser,
    showLoginModal,
    showRegisterModal,
    switchToLogin,
    switchToRegister,
    initAuthUI
} from './js/auth/auth-ui.js';

// ============================================
// PETS IMPORTS
// ============================================
import { 
    fetchAllPets, 
    fetchFeaturedPets,
    fetchRecentPets 
} from './js/pets/pets-api.js';
import { 
    displayPets,
    updateCartCount 
} from './js/pets/pets-ui.js';
import { setupPetFormListeners } from './js/pets/pets-form.js';
import { setupFilterListeners } from './js/pets/pets-filters.js';

// ============================================
// USER IMPORTS
// ============================================
import { 
    loadUserProfile,
    setupProfileListeners,
    triggerAvatarUpload,
    handleAvatarChange,
    toggleEditMode
} from './js/user/profile-ui.js';
import { showMyPets } from './js/user/my-pets.js';
import { 
    showFavorites, 
    showCart,
    loadCart 
} from './js/user/favorites.js';

// ============================================
// WALLET IMPORTS
// ============================================
import { 
    updateWalletDisplay,
    showWallet,
    setupWalletListeners 
} from './js/wallet/wallet-ui.js';

// ============================================
// CHAT IMPORTS
// ============================================
import { 
    openChatWithUser,
    toggleChat,
    setupChatListeners 
} from './js/chat/chat-ui.js';

// ============================================
// UI IMPORTS
// ============================================
import { 
    showModal, 
    closeModal,
    setupModalListeners 
} from './js/ui/modals.js';
import { 
    showNotification,
    showSuccess,
    showError 
} from './js/ui/notifications.js';
import { 
    showLoading, 
    hideLoading 
} from './js/ui/loading.js';
import { 
    scrollToSection,
    lazyLoadImages 
} from './js/ui/utils.js';

// ============================================
// GLOBAL STATE
// ============================================
window.currentUser = null;
window.pets = [];

// ============================================
// GLOBAL FUNCTIONS (for HTML onclick)
// ============================================
window.showModal = showModal;
window.closeModal = closeModal;
window.showNotification = showNotification;
window.showSuccess = showSuccess;
window.showError = showError;
window.showLoading = showLoading;
window.hideLoading = hideLoading;
window.showLoginModal = showLoginModal;
window.showRegisterModal = showRegisterModal;
window.switchToLogin = switchToLogin;
window.switchToRegister = switchToRegister;
window.handleLogin = handleLogin;
window.handleRegister = handleRegister;
window.logout = logout;
window.showMyPets = showMyPets;
window.showFavorites = showFavorites;
window.showCart = showCart;
window.showWallet = showWallet;
window.loadUserProfile = loadUserProfile;
window.triggerAvatarUpload = triggerAvatarUpload;
window.handleAvatarChange = handleAvatarChange;
window.toggleChat = toggleChat;
window.scrollToSection = scrollToSection;
window.updateCartCount = updateCartCount;

// Support chat functions
window.openSupportChat = function() {
    const popup = document.getElementById('support-chat-popup');
    if (popup) {
        popup.style.display = 'flex';
        popup.classList.remove('minimized');
    } else {
        // Fallback: show notification
        showNotification('Tính năng chat hỗ trợ đang được phát triển. Vui lòng liên hệ qua email hoặc hotline.', 'info');
    }
};

window.closeSupportChat = function() {
    const popup = document.getElementById('support-chat-popup');
    if (popup) {
        popup.style.display = 'none';
    }
};

window.minimizeChat = function() {
    const popup = document.getElementById('support-chat-popup');
    if (popup) {
        popup.classList.toggle('minimized');
    }
};

window.quickMessage = function(message) {
    const messageInput = document.getElementById('support-message-input');
    if (messageInput) {
        messageInput.value = message;
        messageInput.focus();
    }
};

window.sendSupportMessage = function() {
    const messageInput = document.getElementById('support-message-input');
    if (!messageInput || !messageInput.value.trim()) {
        showNotification('Vui lòng nhập nội dung tin nhắn', 'error');
        return;
    }
    
    const message = messageInput.value.trim();
    
    // TODO: Implement actual send logic with API
    showNotification('Tin nhắn đã được gửi! Chúng tôi sẽ phản hồi sớm nhất.', 'success');
    messageInput.value = '';
    
    // Add message to chat (placeholder)
    const messagesContainer = document.getElementById('support-messages');
    if (messagesContainer) {
        const messageElement = document.createElement('div');
        messageElement.className = 'message user-message';
        messageElement.innerHTML = `
            <div class="message-content">${message}</div>
            <div class="message-time">${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</div>
        `;
        messagesContainer.appendChild(messageElement);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
};

window.createNewSupportTicket = function() {
    showNotification('Tính năng tạo ticket hỗ trợ đang được phát triển', 'info');
    // TODO: Implement ticket creation form
};

// Profile and settings functions
window.showProfile = function() {
    const currentUser = getCurrentUser();
    if (!currentUser) {
        showNotification('Vui lòng đăng nhập để xem hồ sơ', 'warning');
        showLoginModal();
        return;
    }
    
    // Show modal first
    showModal('profile-modal');
    
    // Then load profile data
    loadUserProfile();
};

window.showSettings = function() {
    showNotification('Tính năng cài đặt đang được phát triển', 'info');
};

// Pet filtering and search functions (will be implemented in pets module)
window.resetAllFilters = function() {
    showNotification('Đang đặt lại bộ lọc...', 'info');
    // TODO: Implement reset filters
};

window.clearPetsSearch = function() {
    const searchInput = document.getElementById('pets-search');
    if (searchInput) {
        searchInput.value = '';
        // Trigger search
        showNotification('Đã xóa tìm kiếm', 'success');
    }
};

window.refreshPets = async function() {
    try {
        showLoading(true, 'Đang làm mới...');
        const pets = await fetchAllPets();
        window.pets = pets;
        displayPets(pets);
        hideLoading();
        showSuccess('Đã làm mới danh sách thú cưng');
    } catch (error) {
        hideLoading();
        showError('Không thể làm mới danh sách');
    }
};

window.loadMorePets = function() {
    showNotification('Đang tải thêm...', 'info');
    // TODO: Implement pagination
};

window.toggleMobileMenu = function() {
    const mobileNav = document.querySelector('.mobile-nav');
    const mobileHeader = document.querySelector('.mobile-header');
    
    if (mobileNav) {
        mobileNav.classList.toggle('active');
    }
    
    if (mobileHeader) {
        mobileHeader.classList.toggle('menu-open');
    }
};

window.switchSellTab = function(tabName) {
    try {
        // Switch tabs in sell modal
        const modal = document.getElementById('sell-pet-modal');
        if (!modal) {
            console.warn('⚠️ Sell modal not found');
            return;
        }
        
        const tabs = modal.querySelectorAll('.tab-btn');
        const contents = modal.querySelectorAll('.tab-content');
        
        if (tabs.length === 0 || contents.length === 0) {
            console.warn('⚠️ Tabs or contents not found in sell modal');
            return;
        }
        
        tabs.forEach(tab => tab.classList.remove('active'));
        contents.forEach(content => content.classList.remove('active'));
        
        const activeTab = modal.querySelector(`[onclick*="switchSellTab('${tabName}')"]`);
        const activeContent = document.getElementById(`${tabName}-tab`); // Add -tab suffix
        
        if (activeTab) {
            activeTab.classList.add('active');
        } else {
            console.warn(`⚠️ Tab button for '${tabName}' not found`);
        }
        
        if (activeContent) {
            activeContent.classList.add('active');
        } else {
            console.warn(`⚠️ Tab content for '${tabName}-tab' not found`);
        }
        
        console.log(`✅ Switched to tab: ${tabName}`);
    } catch (error) {
        console.error('❌ Error switching tab:', error);
    }
};

// ============================================
// APPLICATION INITIALIZATION
// ============================================

/**
 * Update mobile user section
 */
function updateMobileUserSection() {
    const mobileUserSection = document.getElementById('mobile-user-section');
    const currentUser = getCurrentUser();
    
    if (!mobileUserSection) {
        console.warn('⚠️ Mobile user section not found');
        return;
    }
    
    if (currentUser) {
        // Show logged in state with full HTML
        mobileUserSection.style.display = 'flex';
        mobileUserSection.innerHTML = `
            <div class="mobile-user-info">
                <img src="${currentUser.avatar_url || 'data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'32\' height=\'32\' viewBox=\'0 0 32 32\'><circle cx=\'16\' cy=\'16\' r=\'16\' fill=\'%23ddd\'/><circle cx=\'16\' cy=\'13\' r=\'5\' fill=\'%23999\'/><path d=\'M8 28c0-6 3.5-10 8-10s8 4 8 10\' fill=\'%23999\'/></svg>'}" 
                     alt="Avatar" 
                     class="mobile-user-avatar">
                <div class="mobile-user-details">
                    <span class="mobile-user-name">${currentUser.name || 'User'}</span>
                    <span class="mobile-user-balance">
                        <i class="fas fa-wallet"></i> ${(currentUser.balance || 0).toLocaleString('vi-VN')}đ
                    </span>
                </div>
            </div>
            <button class="mobile-menu-btn" onclick="toggleMobileMenu()">
                <i class="fas fa-bars"></i>
            </button>
        `;
        console.log('✅ Mobile user section updated:', currentUser.name);
    } else {
        // Show login button for logged out state
        mobileUserSection.style.display = 'flex';
        mobileUserSection.innerHTML = `
            <button class="btn btn-sm btn-primary" onclick="showLoginModal()">
                <i class="fas fa-sign-in-alt"></i> Đăng nhập
            </button>
        `;
    }
}

/**
 * Initialize application
 */
async function initializeApp() {
    console.log('🚀 Initializing HiPet application...');
    
    try {
        // 1. Check maintenance mode
        const isOnline = await checkMaintenanceMode();
        if (!isOnline) return;
        
        // 2. Initialize authentication
        const user = await initAuth();
        
        if (user) {
            window.currentUser = user;
            updateUIForLoggedInUser(user);
            console.log('✅ User authenticated:', user.name);
            
            // Load user-specific data
            await loadUserData();
        } else {
            updateUIForLoggedOutUser();
            console.log('ℹ️ No authenticated user');
        }
        
        // 3. Load pets data
        await loadPetsData();
        
        // 4. Setup event listeners
        setupEventListeners();
        
        // 5. Setup UI enhancements
        setupUIEnhancements();
        
        // 6. Initialize features
        initializeFeatures();
        
        // 7. Update mobile user section (ensure correct initial state)
        updateMobileUserSection();
        
        console.log('✅ Application initialized successfully');
        
    } catch (error) {
        console.error('❌ Application initialization error:', error);
        showError('Có lỗi khi khởi động ứng dụng');
    }
}

/**
 * Check maintenance mode
 */
async function checkMaintenanceMode() {
    if (window.location.pathname.includes('maintenance.html')) {
        return false;
    }
    
    try {
        const response = await fetch(`${API_BASE}/api/system/status`);
        const data = await response.json();
        
        if (data.success && data.maintenance_mode === true) {
            window.location.href = '/maintenance.html';
            return false;
        }
        
        return true;
    } catch (error) {
        console.error('Maintenance check error:', error);
        return true;
    }
}

/**
 * Load user-specific data
 */
async function loadUserData() {
    try {
        // Update wallet display
        await updateWalletDisplay();
        
        // Load cart
        await loadCart();
        
        // Update cart count
        updateCartCount();
        
    } catch (error) {
        console.error('Load user data error:', error);
    }
}

/**
 * Load pets data
 */
async function loadPetsData() {
    try {
        showLoading(true, 'Đang tải thú cưng...');
        
        const pets = await fetchAllPets();
        window.pets = pets;
        
        displayPets(pets);
        
        hideLoading();
        
        console.log(`✅ Loaded ${pets.length} pets`);
        
    } catch (error) {
        console.error('Load pets error:', error);
        hideLoading();
        showError('Không thể tải danh sách thú cưng');
    }
}

/**
 * Setup user dropdown toggle
 */
function setupUserDropdown() {
    const userSection = document.getElementById('user-menu');
    const userAvatarBtn = document.querySelector('.user-avatar-btn');
    
    if (!userSection || !userAvatarBtn) return;
    
    // Toggle dropdown on click
    userAvatarBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        userSection.classList.toggle('active');
    });
    
    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!userSection.contains(e.target)) {
            userSection.classList.remove('active');
        }
    });
    
    // Close dropdown when clicking dropdown items
    const dropdownItems = userSection.querySelectorAll('.dropdown-item');
    dropdownItems.forEach(item => {
        item.addEventListener('click', () => {
            userSection.classList.remove('active');
        });
    });
    
    console.log('✅ User dropdown configured');
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
    // Auth form listeners
    setupAuthListeners();
    
    // Modal listeners
    setupModalListeners();
    
    // Profile listeners
    setupProfileListeners();
    
    // Pet form listeners
    setupPetFormListeners();
    
    // Filter listeners
    setupFilterListeners();
    
    // Wallet listeners
    setupWalletListeners();
    
    // Chat listeners
    setupChatListeners();
    
    // User dropdown toggle
    setupUserDropdown();
    
    console.log('✅ Event listeners configured');
}

/**
 * Setup auth form listeners
 */
function setupAuthListeners() {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
        console.log('✅ Login form listener attached');
    }
    
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
        console.log('✅ Register form listener attached');
    }
}

/**
 * Setup UI enhancements
 */
function setupUIEnhancements() {
    // Lazy load images
    lazyLoadImages();
    
    // Smooth scroll for navigation
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const href = this.getAttribute('href');
            
            // Skip if href is just '#' or empty
            if (!href || href === '#' || href.length <= 1) {
                return;
            }
            
            e.preventDefault();
            const target = document.querySelector(href);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });
    
    console.log('✅ UI enhancements applied');
}

/**
 * Initialize features
 */
function initializeFeatures() {
    // Initialize auth UI with dependencies
    initAuthUI({
        showModal,
        closeModal,
        showNotification,
        updateWalletDisplay,
        loadConversations: () => {}, // placeholder
        updateUserBalance: () => {}, // placeholder
        updateMobileUserSection: updateMobileUserSection
    });
    
    // Check for query parameters
    const urlParams = new URLSearchParams(window.location.search);
    const action = urlParams.get('action');
    
    if (action === 'login') {
        showModal('login-modal');
    } else if (action === 'register') {
        showModal('register-modal');
    }
    
    // Setup search
    setupSearch();
    
    // Setup notifications
    checkNotifications();
}

/**
 * Setup search functionality
 */
function setupSearch() {
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase();
            if (query.length >= 2) {
                const filtered = window.pets.filter(pet => 
                    pet.name.toLowerCase().includes(query) ||
                    pet.description?.toLowerCase().includes(query)
                );
                displayPets(filtered);
            } else if (query.length === 0) {
                displayPets(window.pets);
            }
        });
    }
}

/**
 * Check notifications
 */
async function checkNotifications() {
    const user = getCurrentUser();
    if (!user) return;
    
    // Check for unread messages, new favorites, etc.
    // TODO: Implement notification checking
}

/**
 * Logout function
 */
async function logout() {
    try {
        await authLogout();
        clearUserState();
        window.currentUser = null;
        updateUIForLoggedOutUser();
        showSuccess('Đã đăng xuất thành công');
        
        // Reload page to clear data
        setTimeout(() => {
            window.location.reload();
        }, 1000);
        
    } catch (error) {
        console.error('Logout error:', error);
        showError('Có lỗi khi đăng xuất');
    }
}

// ============================================
// START APPLICATION
// ============================================

// Wait for DOM to be ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}

// ============================================
// EXPOSE FUNCTIONS TO WINDOW (for HTML onclick)
// ============================================
window.toggleEditMode = toggleEditMode;

// Export for testing
export { initializeApp, logout };
