/**
 * UI Formatters Module
 * Utility functions for formatting display data
 */

/**
 * Format price to VND currency
 * @param {number} price
 * @returns {string}
 */
export function formatPrice(price) {
    if (!price && price !== 0) return '0₫';
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
    }).format(price);
}

/**
 * Format age in months to readable string
 * @param {number} ageMonths
 * @returns {string}
 */
export function formatAge(ageMonths) {
    if (!ageMonths) return 'Chưa rõ';
    
    if (ageMonths < 12) {
        return `${ageMonths} tháng`;
    } else {
        const years = Math.floor(ageMonths / 12);
        const months = ageMonths % 12;
        if (months === 0) {
            return `${years} năm`;
        }
        return `${years} năm ${months} tháng`;
    }
}

/**
 * Format date to Vietnamese readable format
 * @param {string|Date} dateString
 * @returns {string}
 */
export function formatDate(dateString) {
    if (!dateString) return 'Chưa rõ';
    const date = new Date(dateString);
    return date.toLocaleDateString('vi-VN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

/**
 * Format relative join date
 * @param {string} dateString
 * @returns {string}
 */
export function formatJoinDate(dateString) {
    if (!dateString) return 'Chưa rõ';
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 30) return `${diffDays} ngày`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} tháng`;
    return `${Math.floor(diffDays / 365)} năm`;
}

/**
 * Format relative post date
 * @param {string} dateString
 * @returns {string}
 */
export function formatPostDate(dateString) {
    if (!dateString) return 'Chưa rõ';
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Hôm nay';
    if (diffDays === 1) return 'Hôm qua';
    if (diffDays < 7) return `${diffDays} ngày trước`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} tuần trước`;
    return `${Math.floor(diffDays / 30)} tháng trước`;
}

/**
 * Get pet category label in Vietnamese
 * @param {string} category
 * @returns {string}
 */
export function getCategoryLabel(category) {
    const labels = {
        'dog': 'Chó',
        'cat': 'Mèo',
        'bird': 'Chim',
        'fish': 'Cá',
        'rabbit': 'Thỏ',
        'hamster': 'Chuột Hamster',
        'reptile': 'Bò sát',
        'other': 'Khác'
    };
    return labels[category] || category || 'Chưa phân loại';
}

/**
 * Get health status label
 * @param {string} status
 * @returns {string}
 */
export function getHealthStatusLabel(status) {
    const labels = {
        'healthy': 'Khỏe mạnh',
        'sick': 'Đang bệnh',
        'recovering': 'Đang hồi phục',
        'unknown': 'Chưa rõ'
    };
    return labels[status] || 'Chưa cập nhật';
}

/**
 * Generate star rating HTML
 * @param {number} rating - Rating from 0-5
 * @returns {string}
 */
export function generateStars(rating) {
    const fullStars = Math.floor(rating);
    const hasHalf = rating % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (hasHalf ? 1 : 0);
    
    let stars = '';
    for (let i = 0; i < fullStars; i++) {
        stars += '<i class="fas fa-star"></i>';
    }
    if (hasHalf) {
        stars += '<i class="fas fa-star-half-alt"></i>';
    }
    for (let i = 0; i < emptyStars; i++) {
        stars += '<i class="far fa-star"></i>';
    }
    return stars;
}

/**
 * Get icon class for pet type
 * @param {string} type
 * @returns {string}
 */
export function getTypeIcon(type) {
    const icons = {
        'dog': 'dog',
        'cat': 'cat',
        'bird': 'dove',
        'fish': 'fish',
        'rabbit': 'rabbit-fast',
        'hamster': 'otter',
        'reptile': 'spider',
        'other': 'paw'
    };
    return icons[type] || 'paw';
}

/**
 * Truncate text to specified length
 * @param {string} text
 * @param {number} maxLength
 * @returns {string}
 */
export function truncateText(text, maxLength = 100) {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}

/**
 * Format number with commas
 * @param {number} num
 * @returns {string}
 */
export function formatNumber(num) {
    if (!num && num !== 0) return '0';
    return num.toLocaleString('vi-VN');
}

/**
 * Format file size
 * @param {number} bytes
 * @returns {string}
 */
export function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Capitalize first letter
 * @param {string} str
 * @returns {string}
 */
export function capitalizeFirst(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Get gender label in Vietnamese
 * @param {string} gender
 * @returns {string}
 */
export function getGenderLabel(gender) {
    const labels = {
        'male': 'Đực',
        'female': 'Cái',
        'unknown': 'Chưa rõ'
    };
    return labels[gender] || 'Chưa rõ';
}

/**
 * Get pet status badge HTML
 * @param {object} pet
 * @returns {string}
 */
export function getPetStatusBadges(pet) {
    const badges = [];
    
    if (pet.status === 'pending') {
        badges.push('<span class="badge pending">⏳ Đang duyệt</span>');
    }
    if (pet.status === 'rejected') {
        badges.push('<span class="badge rejected">❌ Bị từ chối</span>');
    }
    if (pet.is_featured) {
        badges.push('<span class="badge featured">⭐ Nổi bật</span>');
    }
    if (pet.is_urgent) {
        badges.push('<span class="badge urgent">🔥 Gấp</span>');
    }
    
    return badges.join('');
}

/**
 * Format phone number to Vietnamese format
 * @param {string} phone
 * @returns {string}
 */
export function formatPhoneNumber(phone) {
    if (!phone) return '';
    // Remove all non-digits
    const cleaned = phone.replace(/\D/g, '');
    // Format as Vietnamese phone number: 0xxx xxx xxx
    if (cleaned.length === 10 && cleaned.startsWith('0')) {
        return `${cleaned.slice(0, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`;
    }
    return phone;
}

/**
 * Get type label in Vietnamese
 * @param {string} type
 * @returns {string}
 */
export function getTypeLabel(type) {
    const labels = {
        dog: 'Chó',
        cat: 'Mèo',
        bird: 'Chim',
        fish: 'Cá',
        rabbit: 'Thỏ'
    };
    return labels[type] || type;
}
