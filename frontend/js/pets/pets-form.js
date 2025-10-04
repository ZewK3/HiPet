/**
 * Pets Form Module
 * Handles pet creation and editing forms
 */

import { createPet } from './pets-api.js';
import { PROVINCES } from '../core/config.js';
import { state } from '../core/state.js';

// Forward declare functions from other modules
let showLoading, showNotification, showLoginModal, closeModal, showModal;
let fetchPets, invalidateUserDataCache;

/**
 * Initialize dependencies
 */
export function initPetsForm(dependencies) {
    ({ 
        showLoading, 
        showNotification, 
        showLoginModal,
        closeModal,
        showModal,
        fetchPets,
        invalidateUserDataCache
    } = dependencies);
}

/**
 * Handle add pet form submission
 * @param {Event} e - Form submit event
 */
export async function handleAddPet(e) {
    e.preventDefault();
    
    const currentUser = state.getCurrentUser();
    if (!currentUser) {
        if (showLoginModal) showLoginModal();
        return;
    }
    
    const formData = new FormData(e.target);
    const petImages = document.getElementById('pet-images');
    
    // Convert age to months
    const age = parseInt(formData.get('age')) || 0;
    const ageUnit = formData.get('age_unit') || 'months';
    const ageMonths = ageUnit === 'years' ? age * 12 : age;
    
    const petData = {
        // Basic Information - Match schema v3.0
        name: formData.get('name'),
        species: formData.get('species'), // Chủng loại: "Mèo", "Chó", "Chim", "Cá"
        breed: formData.get('breed'), // Giống loài: "Mèo Anh lông ngắn"
        gender: formData.get('gender') || 'unknown',
        age_months: ageMonths,
        
        // Health Information
        vaccinated: formData.get('vaccinated') === '1' ? 1 : 0,
        
        // Price & Location
        price: parseInt(formData.get('price')),
        quantity: parseInt(formData.get('quantity')) || 1,
        location: formData.get('location'),
        
        // Description
        description: formData.get('description')
    };
    
    // Validate required fields
    if (!petData.name || !petData.species || !petData.breed || !petData.price) {
        if (showNotification) {
            showNotification('Vui lòng điền đầy đủ thông tin bắt buộc (Tên, Chủng loại, Giống, Giá)', 'error');
        }
        return;
    }
    
    try {
        if (showLoading) showLoading(true);
        if (showNotification) {
            showNotification('Đang tạo tin đăng với hình ảnh...', 'info');
        }
        
        // Create FormData with all pet data and images
        const submitFormData = new FormData();
        
        // Add pet data to FormData
        Object.keys(petData).forEach(key => {
            if (petData[key] !== null && petData[key] !== undefined && petData[key] !== '') {
                submitFormData.append(key, petData[key]);
            }
        });
        
        // Add image files to FormData
        if (petImages && petImages.files.length > 0) {
            for (let i = 0; i < petImages.files.length && i < 5; i++) {
                submitFormData.append('images', petImages.files[i]);
            }
        }
        
        const authToken = localStorage.getItem('authToken');
        const result = await createPet(submitFormData, authToken);
        
        if (result.success) {
            // Check if the pet needs moderation
            if (result.needsModeration) {
                if (showNotification) {
                    showNotification('📝 Tin đăng đã được gửi và đang chờ duyệt!', 'info');
                }
                
                // Show detailed moderation message
                setTimeout(() => {
                    showModerationModal(petData.name);
                }, 1000);
            } else {
                if (showNotification) {
                    showNotification('✅ Đăng tin thành công!', 'success');
                    setTimeout(() => {
                        showNotification(`🎉 Tin "${petData.name}" đã được đăng thành công!`, 'success');
                    }, 1000);
                }
            }
            
            e.target.reset();
            const imagePreview = document.getElementById('image-preview');
            if (imagePreview) imagePreview.innerHTML = '';
            
            // Invalidate user data cache since pets have changed
            if (invalidateUserDataCache) invalidateUserDataCache();
            
            // Close modal and refresh
            if (closeModal) closeModal('sell-pet-modal');
            if (fetchPets) fetchPets();
        } else {
            if (showNotification) {
                showNotification(result.message || 'Không thể đăng tin', 'error');
            }
        }
    } catch (error) {
        console.error('Add pet error:', error);
        if (showNotification) {
            showNotification('Có lỗi xảy ra khi đăng tin. Vui lòng thử lại.', 'error');
        }
    } finally {
        if (showLoading) showLoading(false);
    }
}

/**
 * Show moderation information modal
 * @param {string} petName
 */
export function showModerationModal(petName) {
    // Remove existing moderation modal if any
    const existingModal = document.getElementById('moderation-info-modal');
    if (existingModal) {
        existingModal.remove();
    }

    const modal = document.createElement('div');
    modal.id = 'moderation-info-modal';
    modal.className = 'modal show';
    
    modal.innerHTML = `
        <div class="modal-content moderation-modal">
            <div class="modal-header">
                <h3>📝 Tin đăng đang chờ duyệt</h3>
                <span class="close" onclick="window.closeModerationModal?.()">&times;</span>
            </div>
            <div class="modal-body">
                <div class="moderation-info">
                    <div class="moderation-icon">
                        <i class="fas fa-clock" style="font-size: 3rem; color: #f39c12; margin-bottom: 1rem;"></i>
                    </div>
                    
                    <h4>Tin "${petName}" đã được gửi thành công!</h4>
                    
                    <div class="moderation-details">
                        <p><strong>📋 Quy trình duyệt tin:</strong></p>
                        <ul class="moderation-steps">
                            <li>✅ Tin đăng đã được gửi</li>
                            <li>⏳ Đang chờ kiểm duyệt (1-24 giờ)</li>
                            <li>📧 Thông báo kết quả qua email</li>
                            <li>🚀 Xuất bản trên trang chủ</li>
                        </ul>
                        
                        <div class="moderation-note">
                            <p><strong>📝 Lưu ý:</strong></p>
                            <ul>
                                <li>Chúng tôi sẽ kiểm tra thông tin và hình ảnh</li>
                                <li>Tin tuân thủ quy định sẽ được duyệt trong 1-24 giờ</li>
                                <li>Bạn có thể xem trạng thái tin trong phần "Tin đăng của tôi"</li>
                                <li>Nếu tin bị từ chối, chúng tôi sẽ gửi email kèm lý do</li>
                            </ul>
                        </div>
                        
                        <div class="moderation-contact">
                            <p><strong>❓ Cần hỗ trợ?</strong></p>
                            <p>Liên hệ: <a href="mailto:support@hipet.vn">support@hipet.vn</a></p>
                        </div>
                    </div>
                    
                    <div class="moderation-actions">
                        <button class="btn btn-primary" onclick="window.viewMyPosts?.()">
                            <i class="fas fa-list"></i> Xem tin đăng của tôi
                        </button>
                        <button class="btn btn-outline" onclick="window.closeModerationModal?.()">
                            <i class="fas fa-times"></i> Đóng
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Add click outside to close
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModerationModal();
        }
    });
}

/**
 * Close moderation modal
 */
export function closeModerationModal() {
    const modal = document.getElementById('moderation-info-modal');
    if (modal) {
        modal.remove();
    }
}

/**
 * View user's posts (including pending ones)
 */
export function viewMyPosts() {
    closeModerationModal();
    
    // Switch to profile tab or open user posts view
    if (showModal) {
        showModal('user-profile-modal');
        
        // Switch to posts tab if available
        setTimeout(() => {
            const postsTab = document.querySelector('[data-tab="posts"]');
            if (postsTab) {
                postsTab.click();
            }
        }, 500);
    } else {
        // Fallback - show notification
        if (showNotification) {
            showNotification('Đang chuyển đến trang quản lý tin đăng...', 'info');
        }
    }
}

/**
 * Populate location select with Vietnam provinces
 */
export function populateLocationSelect() {
    const locationSelect = document.getElementById('pet-location');
    if (!locationSelect) return;
    
    // Clear existing options except the first one
    locationSelect.innerHTML = '<option value="">-- Chọn tỉnh/thành phố --</option>';
    
    // Add provinces as options
    PROVINCES.forEach(province => {
        const option = document.createElement('option');
        option.value = province;
        option.textContent = province;
        locationSelect.appendChild(option);
    });
}

/**
 * Handle image preview for pet form
 * @param {Event} e - Input change event
 */
export function handleImagePreview(e) {
    const files = e.target.files;
    const preview = document.getElementById('image-preview');
    if (!preview) return;
    
    preview.innerHTML = '';
    
    if (files.length === 0) {
        preview.innerHTML = '<p class="preview-hint">Chưa có ảnh nào được chọn</p>';
        return;
    }
    
    if (files.length > 5) {
        if (showNotification) {
            showNotification('Chỉ được chọn tối đa 5 ảnh', 'warning');
        }
    }
    
    Array.from(files).slice(0, 5).forEach((file, index) => {
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const imgContainer = document.createElement('div');
                imgContainer.className = 'preview-image';
                imgContainer.innerHTML = `
                    <img src="${e.target.result}" alt="Preview ${index + 1}">
                    <div class="preview-badge">${index === 0 ? 'Ảnh chính' : `Ảnh ${index + 1}`}</div>
                `;
                preview.appendChild(imgContainer);
            };
            reader.readAsDataURL(file);
        }
    });
}

/**
 * Validate pet form data
 * @param {FormData} formData
 * @returns {{valid: boolean, errors: Array}}
 */
export function validatePetForm(formData) {
    const errors = [];
    
    // Required fields
    if (!formData.get('name') || formData.get('name').trim() === '') {
        errors.push('Tên thú cưng là bắt buộc');
    }
    
    if (!formData.get('type')) {
        errors.push('Loại thú cưng là bắt buộc');
    }
    
    const price = parseInt(formData.get('price'));
    if (!price || price <= 0) {
        errors.push('Giá phải lớn hơn 0');
    }
    
    if (price > 1000000000) {
        errors.push('Giá không được vượt quá 1 tỷ VNĐ');
    }
    
    // Optional validations
    const age = parseInt(formData.get('age'));
    if (age && age < 0) {
        errors.push('Tuổi không được âm');
    }
    
    if (age && age > 300) {
        errors.push('Tuổi không hợp lệ (quá 300 tháng)');
    }
    
    const description = formData.get('description');
    if (description && description.length > 5000) {
        errors.push('Mô tả không được vượt quá 5000 ký tự');
    }
    
    return {
        valid: errors.length === 0,
        errors
    };
}

/**
 * Reset pet form
 * @param {string} formId
 */
export function resetPetForm(formId = 'add-pet-form') {
    const form = document.getElementById(formId);
    if (form) {
        form.reset();
        
        const imagePreview = document.getElementById('image-preview');
        if (imagePreview) {
            imagePreview.innerHTML = '<p class="preview-hint">Chọn ảnh để xem trước</p>';
        }
    }
}

/**
 * Setup pet form event listeners
 */
export function setupPetFormListeners() {
    // Image preview listener
    const petImagesInput = document.getElementById('pet-images');
    if (petImagesInput) {
        petImagesInput.addEventListener('change', handleImagePreview);
    }
    
    // Form submit listener
    const addPetForm = document.getElementById('add-pet-form');
    if (addPetForm) {
        addPetForm.addEventListener('submit', handleAddPet);
    }
    
    // Location select population
    populateLocationSelect();
}
