/**
 * Loading Module
 * Handles loading indicators and spinners
 */

/**
 * Show loading indicator
 * @param {boolean} show - Show or hide loading
 * @param {string} message - Optional loading message
 */
export function showLoading(show, message = 'Đang tải...') {
    const loading = document.getElementById('loading');
    
    if (loading) {
        loading.style.display = show ? 'flex' : 'none';
        
        // Update message if provided
        const loadingMessage = loading.querySelector('.loading-message');
        if (loadingMessage && message) {
            loadingMessage.textContent = message;
        }
    } else {
        console.warn('Loading element not found');
        
        // Create loading element if not exists
        if (show) {
            createLoadingElement(message);
        }
    }
}

/**
 * Hide loading indicator
 */
export function hideLoading() {
    showLoading(false);
}

/**
 * Create loading element
 * @param {string} message - Loading message
 */
function createLoadingElement(message = 'Đang tải...') {
    // Remove existing loading if any
    const existingLoading = document.getElementById('loading');
    if (existingLoading) {
        existingLoading.remove();
    }
    
    const loading = document.createElement('div');
    loading.id = 'loading';
    loading.className = 'loading-overlay';
    loading.innerHTML = `
        <div class="loading-spinner">
            <div class="spinner"></div>
            <div class="loading-message">${message}</div>
        </div>
    `;
    
    document.body.appendChild(loading);
    addLoadingStyles();
}

/**
 * Show button loading state
 * @param {HTMLElement} button - Button element
 * @param {boolean} loading - Loading state
 * @param {string} loadingText - Text to show while loading
 */
export function setButtonLoading(button, loading, loadingText = 'Đang xử lý...') {
    if (!button) return;
    
    if (loading) {
        // Store original content
        button.dataset.originalContent = button.innerHTML;
        button.disabled = true;
        button.innerHTML = `
            <span class="button-spinner"></span>
            <span>${loadingText}</span>
        `;
    } else {
        // Restore original content
        button.disabled = false;
        button.innerHTML = button.dataset.originalContent || button.innerHTML;
    }
}

/**
 * Create inline spinner
 * @param {string} size - Spinner size (small, medium, large)
 * @returns {HTMLElement} Spinner element
 */
export function createSpinner(size = 'medium') {
    const spinner = document.createElement('div');
    spinner.className = `spinner spinner-${size}`;
    return spinner;
}

/**
 * Show loading in container
 * @param {HTMLElement} container - Container element
 * @param {string} message - Loading message
 */
export function showLoadingInContainer(container, message = 'Đang tải...') {
    if (!container) return;
    
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'container-loading';
    loadingDiv.innerHTML = `
        <div class="spinner"></div>
        <div>${message}</div>
    `;
    
    // Clear container and add loading
    container.innerHTML = '';
    container.appendChild(loadingDiv);
}

/**
 * Hide loading in container
 * @param {HTMLElement} container - Container element
 */
export function hideLoadingInContainer(container) {
    if (!container) return;
    
    const loading = container.querySelector('.container-loading');
    if (loading) {
        loading.remove();
    }
}

/**
 * Show skeleton loading
 * @param {HTMLElement} container - Container element
 * @param {number} count - Number of skeleton items
 */
export function showSkeletonLoading(container, count = 3) {
    if (!container) return;
    
    container.innerHTML = '';
    
    for (let i = 0; i < count; i++) {
        const skeleton = document.createElement('div');
        skeleton.className = 'skeleton-item';
        skeleton.innerHTML = `
            <div class="skeleton-image"></div>
            <div class="skeleton-content">
                <div class="skeleton-line"></div>
                <div class="skeleton-line"></div>
                <div class="skeleton-line short"></div>
            </div>
        `;
        container.appendChild(skeleton);
    }
}

/**
 * Add loading styles
 */
function addLoadingStyles() {
    if (document.getElementById('loading-styles')) return;
    
    const style = document.createElement('style');
    style.id = 'loading-styles';
    style.textContent = `
        .loading-overlay {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 9999;
        }
        
        .loading-spinner {
            background: white;
            padding: 30px;
            border-radius: 12px;
            text-align: center;
        }
        
        .spinner {
            width: 40px;
            height: 40px;
            border: 4px solid #f3f4f6;
            border-top-color: #ec4899;
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin: 0 auto 15px;
        }
        
        .spinner-small {
            width: 20px;
            height: 20px;
            border-width: 2px;
        }
        
        .spinner-medium {
            width: 40px;
            height: 40px;
            border-width: 4px;
        }
        
        .spinner-large {
            width: 60px;
            height: 60px;
            border-width: 6px;
        }
        
        .button-spinner {
            display: inline-block;
            width: 16px;
            height: 16px;
            border: 2px solid currentColor;
            border-top-color: transparent;
            border-radius: 50%;
            animation: spin 0.8s linear infinite;
            margin-right: 8px;
            vertical-align: middle;
        }
        
        .container-loading {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 40px;
            gap: 15px;
            color: #6b7280;
        }
        
        .skeleton-item {
            display: flex;
            gap: 15px;
            padding: 15px;
            margin-bottom: 15px;
            background: white;
            border-radius: 8px;
        }
        
        .skeleton-image {
            width: 80px;
            height: 80px;
            background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%);
            background-size: 200% 100%;
            animation: shimmer 1.5s infinite;
            border-radius: 8px;
        }
        
        .skeleton-content {
            flex: 1;
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        
        .skeleton-line {
            height: 12px;
            background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%);
            background-size: 200% 100%;
            animation: shimmer 1.5s infinite;
            border-radius: 4px;
        }
        
        .skeleton-line.short {
            width: 60%;
        }
        
        @keyframes spin {
            to {
                transform: rotate(360deg);
            }
        }
        
        @keyframes shimmer {
            0% {
                background-position: 200% 0;
            }
            100% {
                background-position: -200% 0;
            }
        }
        
        .loading-message {
            color: #374151;
            font-size: 16px;
        }
    `;
    
    document.head.appendChild(style);
}

// Initialize styles
addLoadingStyles();
