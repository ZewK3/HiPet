/**
 * Modals Module
 * Handles modal dialogs management
 */

/**
 * Show modal
 * @param {string} modalId - Modal element ID
 */
export function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden'; // Prevent scrolling
        
        // Special handling for specific modals
        if (modalId === 'sell-pet-modal') {
            populateLocationSelect();
        }
    } else {
        console.warn(`Modal ${modalId} not found`);
    }
}

/**
 * Close/hide modal
 * @param {string} modalId - Modal element ID
 */
export function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = ''; // Restore scrolling
    } else {
        console.warn(`Modal ${modalId} not found`);
    }
}

/**
 * Hide modal (alias for closeModal)
 * @param {string} modalId - Modal element ID
 */
export function hideModal(modalId) {
    closeModal(modalId);
}

/**
 * Toggle modal visibility
 * @param {string} modalId - Modal element ID
 */
export function toggleModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        const isVisible = modal.style.display === 'flex';
        if (isVisible) {
            closeModal(modalId);
        } else {
            showModal(modalId);
        }
    }
}

/**
 * Close all modals
 */
export function closeAllModals() {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        modal.style.display = 'none';
    });
    document.body.style.overflow = '';
}

/**
 * Create and show custom modal
 * @param {Object} options - Modal options
 * @param {string} options.title - Modal title
 * @param {string} options.content - Modal content (HTML)
 * @param {Array} options.buttons - Array of button objects
 * @param {Function} options.onClose - Callback when modal is closed
 * @returns {HTMLElement} Modal element
 */
export function createModal({ title, content, buttons = [], onClose }) {
    // Remove existing custom modal if any
    const existingModal = document.getElementById('custom-modal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Create modal element
    const modal = document.createElement('div');
    modal.id = 'custom-modal';
    modal.className = 'modal';
    modal.style.display = 'flex';
    
    // Create modal content
    const buttonsHtml = buttons.map(btn => `
        <button class="btn ${btn.className || 'btn-primary'}" 
                onclick="${btn.onClick ? `(${btn.onClick.toString()})()` : ''}"
                data-action="${btn.action || ''}">
            ${btn.icon ? `<i class="${btn.icon}"></i>` : ''} ${btn.text}
        </button>
    `).join('');
    
    modal.innerHTML = `
        <div class="modal-content" style="max-width: ${buttons.maxWidth || '500px'}">
            <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
            <h3>${title}</h3>
            <div class="modal-body">
                ${content}
            </div>
            ${buttons.length > 0 ? `
                <div class="modal-actions" style="display: flex; gap: 10px; margin-top: 20px;">
                    ${buttonsHtml}
                </div>
            ` : ''}
        </div>
    `;
    
    // Add to body
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
    
    // Setup close handler
    modal.querySelector('.close').addEventListener('click', () => {
        modal.remove();
        document.body.style.overflow = '';
        if (onClose) onClose();
    });
    
    // Close on backdrop click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
            document.body.style.overflow = '';
            if (onClose) onClose();
        }
    });
    
    return modal;
}

/**
 * Show confirmation dialog
 * @param {Object} options - Confirmation options
 * @param {string} options.title - Dialog title
 * @param {string} options.message - Confirmation message
 * @param {Function} options.onConfirm - Callback on confirm
 * @param {Function} options.onCancel - Callback on cancel
 * @param {string} options.confirmText - Confirm button text
 * @param {string} options.cancelText - Cancel button text
 */
export function showConfirmDialog({ 
    title = 'Xác nhận', 
    message, 
    onConfirm, 
    onCancel,
    confirmText = 'Xác nhận',
    cancelText = 'Hủy'
}) {
    return createModal({
        title,
        content: `<p>${message}</p>`,
        buttons: [
            {
                text: cancelText,
                className: 'btn-outline',
                onClick: () => {
                    document.getElementById('custom-modal').remove();
                    document.body.style.overflow = '';
                    if (onCancel) onCancel();
                }
            },
            {
                text: confirmText,
                className: 'btn-primary',
                onClick: () => {
                    document.getElementById('custom-modal').remove();
                    document.body.style.overflow = '';
                    if (onConfirm) onConfirm();
                }
            }
        ]
    });
}

/**
 * Populate location select (for pet form modal)
 */
function populateLocationSelect() {
    const locationSelect = document.getElementById('pet-location');
    if (!locationSelect) return;
    
    // Get provinces from config (imported at top of file)
    import('../core/config.js').then(({ PROVINCES }) => {
        // Clear existing options except the first one
        locationSelect.innerHTML = '<option value="">-- Chọn tỉnh/thành phố --</option>';
        
        // Add provinces as options
        PROVINCES.forEach(province => {
            const option = document.createElement('option');
            option.value = province;
            option.textContent = province;
            locationSelect.appendChild(option);
        });
    });
}

/**
 * Setup modal listeners
 */
export function setupModalListeners() {
    // Close modals on backdrop click
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            const modalId = e.target.id;
            if (modalId) {
                closeModal(modalId);
            }
        }
    });
    
    // Close modals on ESC key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeAllModals();
        }
    });
    
    // Setup close buttons
    document.querySelectorAll('.modal .close').forEach(closeBtn => {
        closeBtn.addEventListener('click', () => {
            const modal = closeBtn.closest('.modal');
            if (modal && modal.id) {
                closeModal(modal.id);
            }
        });
    });
}
