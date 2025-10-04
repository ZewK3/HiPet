/**
 * Translation System for HiPet
 * Quản lý đa ngôn ngữ cho UI
 * 
 * Usage:
 * import { t, setLanguage, getLanguage } from './translation.js';
 * 
 * // Set language
 * setLanguage('en'); // or 'vi'
 * 
 * // Get translation
 * t('ui.button.submit'); // "Submit" or "Gửi"
 * t('species.dog'); // "Dog" or "Chó"
 */

const STORAGE_KEY = 'hipet_language';
const DEFAULT_LANGUAGE = 'vi';
const API_URL = 'https://api.zewk.fun/api';

// In-memory cache
let currentLanguage = DEFAULT_LANGUAGE;
let translationsCache = new Map();
let loadingPromise = null;

/**
 * Initialize translation system
 */
export function initTranslation() {
    // Load language from localStorage
    const saved = localStorage.getItem(STORAGE_KEY);
    currentLanguage = saved || DEFAULT_LANGUAGE;
    
    // Load translations from API
    loadTranslations();
}

/**
 * Load translations from backend
 */
async function loadTranslations() {
    if (loadingPromise) return loadingPromise;
    
    loadingPromise = fetch(`${API_URL}/translations/${currentLanguage}`)
        .then(res => res.json())
        .then(data => {
            if (data.success && data.translations) {
                // Store in cache: key -> value
                translationsCache = new Map(
                    data.translations.map(t => [t.key, t.value])
                );
            }
        })
        .catch(error => {
            console.error('Failed to load translations:', error);
            // Fallback to default if loading fails
            loadFallbackTranslations();
        })
        .finally(() => {
            loadingPromise = null;
        });
    
    return loadingPromise;
}

/**
 * Fallback translations (embedded)
 */
function loadFallbackTranslations() {
    const fallback = {
        'vi': {
            'ui.button.submit': 'Gửi',
            'ui.button.cancel': 'Hủy',
            'ui.button.save': 'Lưu',
            'ui.button.edit': 'Sửa',
            'ui.button.delete': 'Xóa',
            'ui.button.search': 'Tìm kiếm',
            'ui.label.species': 'Chủng loại',
            'ui.label.breed': 'Giống loài',
            'ui.label.province': 'Tỉnh/Thành phố',
            'ui.label.price': 'Giá',
            'ui.label.quantity': 'Số lượng',
            'ui.label.gender': 'Giới tính',
            'ui.gender.male': 'Đực',
            'ui.gender.female': 'Cái',
            'ui.gender.unknown': 'Không rõ',
            'species.dog': 'Chó',
            'species.cat': 'Mèo',
            'species.bird': 'Chim',
            'species.fish': 'Cá'
        },
        'en': {
            'ui.button.submit': 'Submit',
            'ui.button.cancel': 'Cancel',
            'ui.button.save': 'Save',
            'ui.button.edit': 'Edit',
            'ui.button.delete': 'Delete',
            'ui.button.search': 'Search',
            'ui.label.species': 'Species',
            'ui.label.breed': 'Breed',
            'ui.label.province': 'Province/City',
            'ui.label.price': 'Price',
            'ui.label.quantity': 'Quantity',
            'ui.label.gender': 'Gender',
            'ui.gender.male': 'Male',
            'ui.gender.female': 'Female',
            'ui.gender.unknown': 'Unknown',
            'species.dog': 'Dog',
            'species.cat': 'Cat',
            'species.bird': 'Bird',
            'species.fish': 'Fish'
        }
    };
    
    const data = fallback[currentLanguage] || fallback[DEFAULT_LANGUAGE];
    translationsCache = new Map(Object.entries(data));
}

/**
 * Get translation by key
 * @param {string} key - Translation key (e.g., 'ui.button.submit')
 * @param {object} params - Optional parameters for interpolation
 * @returns {string} Translated text
 */
export function t(key, params = {}) {
    let text = translationsCache.get(key);
    
    // Fallback to key if not found
    if (!text) {
        console.warn(`Translation missing: ${key} (${currentLanguage})`);
        return key;
    }
    
    // Simple parameter interpolation
    // Example: "Hello {name}" with params={name: "John"} -> "Hello John"
    if (Object.keys(params).length > 0) {
        Object.entries(params).forEach(([param, value]) => {
            text = text.replace(`{${param}}`, value);
        });
    }
    
    return text;
}

/**
 * Set current language
 * @param {string} lang - Language code ('vi' or 'en')
 */
export async function setLanguage(lang) {
    if (!['vi', 'en'].includes(lang)) {
        console.error(`Invalid language: ${lang}`);
        return;
    }
    
    currentLanguage = lang;
    localStorage.setItem(STORAGE_KEY, lang);
    
    // Reload translations
    await loadTranslations();
    
    // Trigger custom event for UI update
    window.dispatchEvent(new CustomEvent('languageChanged', { 
        detail: { language: lang } 
    }));
}

/**
 * Get current language
 * @returns {string} Current language code
 */
export function getLanguage() {
    return currentLanguage;
}

/**
 * Get available languages
 * @returns {array} List of available language codes
 */
export function getAvailableLanguages() {
    return [
        { code: 'vi', name: 'Tiếng Việt', flag: '🇻🇳' },
        { code: 'en', name: 'English', flag: '🇬🇧' }
    ];
}

/**
 * Translate multiple keys at once
 * Useful for forms with many labels
 * @param {array} keys - Array of translation keys
 * @returns {object} Object with key-value pairs
 */
export function tMultiple(keys) {
    return keys.reduce((acc, key) => {
        acc[key] = t(key);
        return acc;
    }, {});
}

/**
 * Wait for translations to be loaded
 * @returns {Promise}
 */
export function waitForTranslations() {
    return loadingPromise || Promise.resolve();
}

// Auto-initialize
initTranslation();
