// ==============================================
// CONFIGURATION MODULE
// ==============================================

/**
 * API Configuration
 */
export const API_BASE = 'https://api.zewk.fun';

/**
 * Cache timeout configurations
 */
export const CACHE_TIMEOUTS = {
    USER_DATA: 5 * 60 * 1000, // 5 minutes
    PETS_DATA: 3 * 60 * 1000, // 3 minutes
    CHAT_DATA: 24 * 60 * 60 * 1000 // 24 hours
};

/**
 * Vietnamese provinces list
 */
export const PROVINCES = [
    'Hà Nội', 'Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng', 'Cần Thơ',
    'An Giang', 'Bà Rịa - Vũng Tàu', 'Bắc Giang', 'Bắc Kạn', 'Bạc Liêu',
    'Bắc Ninh', 'Bến Tre', 'Bình Định', 'Bình Dương', 'Bình Phước',
    'Bình Thuận', 'Cà Mau', 'Cao Bằng', 'Đắk Lắk', 'Đắk Nông',
    'Điện Biên', 'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Giang',
    'Hà Nam', 'Hà Tĩnh', 'Hải Dương', 'Hậu Giang', 'Hòa Bình',
    'Hưng Yên', 'Khánh Hòa', 'Kiên Giang', 'Kon Tum', 'Lai Châu',
    'Lâm Đồng', 'Lạng Sơn', 'Lào Cai', 'Long An', 'Nam Định',
    'Nghệ An', 'Ninh Bình', 'Ninh Thuận', 'Phú Thọ', 'Phú Yên',
    'Quảng Bình', 'Quảng Nam', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị',
    'Sóc Trăng', 'Sơn La', 'Tây Ninh', 'Thái Bình', 'Thái Nguyên',
    'Thanh Hóa', 'Thừa Thiên Huế', 'Tiền Giang', 'Trà Vinh', 'Tuyên Quang',
    'Vĩnh Long', 'Vĩnh Phúc', 'Yên Bái'
];

/**
 * Pet species options
 */
export const PET_SPECIES = [
    'Chó', 'Mèo', 'Chim', 'Cá', 'Hamster', 'Thỏ', 'Rùa', 'Khác'
];

/**
 * Pet gender options
 */
export const PET_GENDERS = [
    { value: 'male', label: 'Đực' },
    { value: 'female', label: 'Cái' },
    { value: 'unknown', label: 'Không rõ' }
];

/**
 * Pet status options
 */
export const PET_STATUS = {
    AVAILABLE: 'available',
    PENDING: 'pending',
    SOLD_OUT: 'sold_out',
    HIDDEN: 'hidden',
    DELETED: 'deleted'
};

/**
 * User roles
 */
export const USER_ROLES = {
    USER: 'user',
    ADMIN: 'admin',
    SUPPORT: 'support'
};

/**
 * Chat types
 */
export const CHAT_TYPES = {
    PRIVATE: 'private',
    GROUP: 'group',
    SUPPORT: 'support'
};

/**
 * Message types
 */
export const MESSAGE_TYPES = {
    TEXT: 'text',
    IMAGE: 'image',
    SYSTEM: 'system'
};

export default {
    API_BASE,
    CACHE_TIMEOUTS,
    PROVINCES,
    PET_SPECIES,
    PET_GENDERS,
    PET_STATUS,
    USER_ROLES,
    CHAT_TYPES,
    MESSAGE_TYPES
};
