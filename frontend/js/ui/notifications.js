/**
 * Notifications Module
 * Handles toast notifications and alerts
 */

// Notification queue
const notificationQueue = [];
let isProcessingQueue = false;

/**
 * Notification Manager Class
 */
class NotificationManager {
    constructor() {
        this.container = null;
        this.init();
    }
    
    /**
     * Initialize notification container
     */
    init() {
        // Create container if not exists
        if (!document.getElementById('notification-container')) {
            this.container = document.createElement('div');
            this.container.id = 'notification-container';
            this.container.className = 'notification-container';
            document.body.appendChild(this.container);
        } else {
            this.container = document.getElementById('notification-container');
        }
    }
    
    /**
     * Show notification
     * @param {string} message - Notification message
     * @param {string} type - Notification type (success, error, warning, info)
     * @param {number} duration - Duration in milliseconds
     */
    show(message, type = 'info', duration = 3000) {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type} show`;
        
        // Icon based on type
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-times-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        
        notification.innerHTML = `
            <i class="fas ${icons[type] || icons.info}"></i>
            <span class="notification-message">${message}</span>
            <button class="notification-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        this.container.appendChild(notification);
        
        // Auto remove after duration
        if (duration > 0) {
            setTimeout(() => {
                notification.classList.remove('show');
                setTimeout(() => notification.remove(), 300);
            }, duration);
        }
        
        // Remove on close button
        notification.querySelector('.notification-close').addEventListener('click', () => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        });
        
        return notification;
    }
    
    /**
     * Show success notification
     * @param {string} message - Message
     * @param {number} duration - Duration
     */
    success(message, duration = 3000) {
        return this.show(message, 'success', duration);
    }
    
    /**
     * Show error notification
     * @param {string} message - Message
     * @param {number} duration - Duration
     */
    error(message, duration = 4000) {
        return this.show(message, 'error', duration);
    }
    
    /**
     * Show warning notification
     * @param {string} message - Message
     * @param {number} duration - Duration
     */
    warning(message, duration = 3500) {
        return this.show(message, 'warning', duration);
    }
    
    /**
     * Show info notification
     * @param {string} message - Message
     * @param {number} duration - Duration
     */
    info(message, duration = 3000) {
        return this.show(message, 'info', duration);
    }
    
    /**
     * Clear all notifications
     */
    clear() {
        if (this.container) {
            this.container.innerHTML = '';
        }
    }
}

// Create singleton instance
const notificationManager = new NotificationManager();

/**
 * Show notification (wrapper function)
 * @param {string} message - Notification message
 * @param {string} type - Notification type
 * @param {number} duration - Duration in milliseconds
 */
export function showNotification(message, type = 'info', duration = 3000) {
    return notificationManager.show(message, type, duration);
}

/**
 * Show success notification
 * @param {string} message - Message
 * @param {number} duration - Duration
 */
export function showSuccess(message, duration) {
    return notificationManager.success(message, duration);
}

/**
 * Show error notification
 * @param {string} message - Message
 * @param {number} duration - Duration
 */
export function showError(message, duration) {
    return notificationManager.error(message, duration);
}

/**
 * Show warning notification
 * @param {string} message - Message
 * @param {number} duration - Duration
 */
export function showWarning(message, duration) {
    return notificationManager.warning(message, duration);
}

/**
 * Show info notification
 * @param {string} message - Message
 * @param {number} duration - Duration
 */
export function showInfo(message, duration) {
    return notificationManager.info(message, duration);
}

/**
 * Clear all notifications
 */
export function clearNotifications() {
    notificationManager.clear();
}

/**
 * Show alert dialog
 * @param {string} message - Alert message
 * @param {string} title - Alert title
 */
export function showAlert(message, title = 'Thông báo') {
    // Use browser alert as fallback
    if (window.confirm) {
        alert(`${title}\n\n${message}`);
    } else {
        console.log(`${title}: ${message}`);
    }
}

/**
 * Show confirm dialog
 * @param {string} message - Confirmation message
 * @param {Function} onConfirm - Callback on confirm
 * @param {Function} onCancel - Callback on cancel
 */
export function showConfirm(message, onConfirm, onCancel) {
    const result = confirm(message);
    if (result && onConfirm) {
        onConfirm();
    } else if (!result && onCancel) {
        onCancel();
    }
    return result;
}

/**
 * Export notification manager instance
 */
export { notificationManager };

/**
 * Add notification styles
 */
export function addNotificationStyles() {
    if (document.getElementById('notification-styles')) return;
    
    const style = document.createElement('style');
    style.id = 'notification-styles';
    style.textContent = `
        .notification-container {
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 10000;
            display: flex;
            flex-direction: column;
            gap: 10px;
            pointer-events: none;
        }
        
        .notification {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 12px 16px;
            background: white;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            min-width: 300px;
            max-width: 400px;
            opacity: 0;
            transform: translateX(100%);
            transition: all 0.3s ease;
            pointer-events: all;
        }
        
        .notification.show {
            opacity: 1;
            transform: translateX(0);
        }
        
        .notification i:first-child {
            font-size: 20px;
        }
        
        .notification-success {
            border-left: 4px solid #10b981;
        }
        
        .notification-success i:first-child {
            color: #10b981;
        }
        
        .notification-error {
            border-left: 4px solid #ef4444;
        }
        
        .notification-error i:first-child {
            color: #ef4444;
        }
        
        .notification-warning {
            border-left: 4px solid #f59e0b;
        }
        
        .notification-warning i:first-child {
            color: #f59e0b;
        }
        
        .notification-info {
            border-left: 4px solid #3b82f6;
        }
        
        .notification-info i:first-child {
            color: #3b82f6;
        }
        
        .notification-message {
            flex: 1;
            font-size: 14px;
            color: #374151;
        }
        
        .notification-close {
            background: none;
            border: none;
            cursor: pointer;
            padding: 4px;
            color: #9ca3af;
            transition: color 0.2s;
        }
        
        .notification-close:hover {
            color: #374151;
        }
        
        @media (max-width: 768px) {
            .notification-container {
                left: 10px;
                right: 10px;
                top: 10px;
            }
            
            .notification {
                min-width: auto;
                max-width: none;
            }
        }
    `;
    
    document.head.appendChild(style);
}

// Initialize styles
addNotificationStyles();
