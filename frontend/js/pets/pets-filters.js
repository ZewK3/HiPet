/**
 * Pets Filters Module
 * Handles pet search, filtering, and sorting functionality
 */

import { filterPetsLocal, searchPets } from './pets-api.js';
import { displayPets } from './pets-ui.js';

// Store current filter state
let currentFilters = {
    type: '',
    priceMin: null,
    priceMax: null,
    location: '',
    species: '',
    gender: '',
    ageMin: null,
    ageMax: null,
    sortBy: 'newest'
};

let allPets = [];

/**
 * Initialize filters with pets data
 * @param {Array} pets - Array of all pets
 */
export function initFilters(pets) {
    allPets = pets || [];
}

/**
 * Apply filters to pets array
 * @param {object} filters - Filter criteria
 */
export function applyFilters(filters = {}) {
    // Update current filters
    currentFilters = { ...currentFilters, ...filters };
    
    // Filter pets
    let filteredPets = filterPetsLocal(allPets, currentFilters);
    
    // Sort pets
    filteredPets = sortPets(filteredPets, currentFilters.sortBy);
    
    // Display filtered pets
    displayPets(filteredPets);
    
    // Update filter UI
    updateFilterUI(filteredPets.length);
}

/**
 * Filter pets by type
 * @param {string} type - Pet type (dog, cat, bird, etc.)
 */
export function filterByType(type) {
    const typeFilterElement = document.getElementById('type-filter');
    if (typeFilterElement) {
        typeFilterElement.value = type;
    }
    
    applyFilters({ type });
}

/**
 * Filter pets by price range
 * @param {number} min - Minimum price
 * @param {number} max - Maximum price
 */
export function filterByPriceRange(min, max) {
    applyFilters({ priceMin: min, priceMax: max });
}

/**
 * Filter pets by location
 * @param {string} location
 */
export function filterByLocation(location) {
    applyFilters({ location });
}

/**
 * Filter pets by gender
 * @param {string} gender - male, female, or unknown
 */
export function filterByGender(gender) {
    applyFilters({ gender });
}

/**
 * Filter pets by age range (in months)
 * @param {number} min
 * @param {number} max
 */
export function filterByAgeRange(min, max) {
    applyFilters({ ageMin: min, ageMax: max });
}

/**
 * Quick filter presets
 */
export const quickFilters = {
    /**
     * Show only featured pets
     */
    featured() {
        const featured = allPets.filter(pet => pet.is_featured);
        displayPets(featured);
        updateFilterUI(featured.length);
    },
    
    /**
     * Show urgent pets (need quick sale)
     */
    urgent() {
        const urgent = allPets.filter(pet => pet.is_urgent);
        displayPets(urgent);
        updateFilterUI(urgent.length);
    },
    
    /**
     * Show pets under 5 million VND
     */
    affordable() {
        applyFilters({ priceMin: 0, priceMax: 5000000 });
    },
    
    /**
     * Show puppies/kittens (under 6 months)
     */
    babies() {
        applyFilters({ ageMin: 0, ageMax: 6 });
    },
    
    /**
     * Show adult pets (over 12 months)
     */
    adults() {
        applyFilters({ ageMin: 12, ageMax: null });
    }
};

/**
 * Sort pets by criteria
 * @param {Array} pets
 * @param {string} sortBy
 * @returns {Array}
 */
export function sortPets(pets, sortBy) {
    const sorted = [...pets];
    
    switch (sortBy) {
        case 'price-asc':
            return sorted.sort((a, b) => (a.price || 0) - (b.price || 0));
        
        case 'price-desc':
            return sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
        
        case 'name-asc':
            return sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        
        case 'name-desc':
            return sorted.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
        
        case 'age-asc':
            return sorted.sort((a, b) => (a.age_months || 0) - (b.age_months || 0));
        
        case 'age-desc':
            return sorted.sort((a, b) => (b.age_months || 0) - (a.age_months || 0));
        
        case 'popular':
            return sorted.sort((a, b) => {
                const aScore = (a.view_count || 0) + (a.favorite_count || 0) * 2;
                const bScore = (b.view_count || 0) + (b.favorite_count || 0) * 2;
                return bScore - aScore;
            });
        
        case 'newest':
        default:
            return sorted.sort((a, b) => {
                const dateA = new Date(a.created_at || 0);
                const dateB = new Date(b.created_at || 0);
                return dateB - dateA;
            });
    }
}

/**
 * Search pets by query string
 * @param {string} query
 */
export async function searchPetsByQuery(query) {
    if (!query || query.trim().length < 2) {
        // Show all pets if query is too short
        applyFilters({});
        return;
    }
    
    try {
        // Try API search first
        const results = await searchPets(query, currentFilters);
        displayPets(results);
        updateFilterUI(results.length);
    } catch (error) {
        console.error('Search error:', error);
        // Fallback to local search
        const results = localSearch(query);
        displayPets(results);
        updateFilterUI(results.length);
    }
}

/**
 * Local search implementation
 * @param {string} query
 * @returns {Array}
 */
function localSearch(query) {
    const lowerQuery = query.toLowerCase().trim();
    
    return allPets.filter(pet => {
        // Search in name
        if (pet.name && pet.name.toLowerCase().includes(lowerQuery)) {
            return true;
        }
        
        // Search in breed
        if (pet.breed && pet.breed.toLowerCase().includes(lowerQuery)) {
            return true;
        }
        
        // Search in description
        if (pet.description && pet.description.toLowerCase().includes(lowerQuery)) {
            return true;
        }
        
        // Search in location
        if (pet.location && pet.location.toLowerCase().includes(lowerQuery)) {
            return true;
        }
        
        // Search in tags
        if (pet.tags && pet.tags.toLowerCase().includes(lowerQuery)) {
            return true;
        }
        
        return false;
    });
}

/**
 * Clear all filters and show all pets
 */
export function clearFilters() {
    currentFilters = {
        type: '',
        priceMin: null,
        priceMax: null,
        location: '',
        species: '',
        gender: '',
        ageMin: null,
        ageMax: null,
        sortBy: 'newest'
    };
    
    // Reset filter UI elements
    const typeFilter = document.getElementById('type-filter');
    if (typeFilter) typeFilter.value = '';
    
    const priceFilter = document.getElementById('price-filter');
    if (priceFilter) priceFilter.value = '';
    
    const locationFilter = document.getElementById('location-filter');
    if (locationFilter) locationFilter.value = '';
    
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.value = '';
    
    // Show all pets
    displayPets(allPets);
    updateFilterUI(allPets.length);
}

/**
 * Update filter UI with result count
 * @param {number} count
 */
function updateFilterUI(count) {
    const resultCount = document.getElementById('filter-result-count');
    if (resultCount) {
        resultCount.textContent = `Hiển thị ${count} kết quả`;
    }
    
    // Show/hide clear filters button
    const clearBtn = document.getElementById('clear-filters-btn');
    if (clearBtn) {
        const hasActiveFilters = Object.values(currentFilters).some(v => 
            v !== '' && v !== null && v !== 'newest'
        );
        clearBtn.style.display = hasActiveFilters ? 'block' : 'none';
    }
}

/**
 * Setup filter event listeners
 */
export function setupFilterListeners() {
    // Type filter
    const typeFilter = document.getElementById('type-filter');
    if (typeFilter) {
        typeFilter.addEventListener('change', (e) => {
            filterByType(e.target.value);
        });
    }
    
    // Price filter
    const priceFilter = document.getElementById('price-filter');
    if (priceFilter) {
        priceFilter.addEventListener('change', (e) => {
            const value = e.target.value;
            if (value) {
                const [min, max] = value.split('-').map(Number);
                filterByPriceRange(min, max);
            } else {
                filterByPriceRange(null, null);
            }
        });
    }
    
    // Location filter
    const locationFilter = document.getElementById('location-filter');
    if (locationFilter) {
        locationFilter.addEventListener('change', (e) => {
            filterByLocation(e.target.value);
        });
    }
    
    // Sort dropdown
    const sortSelect = document.getElementById('sort-pets');
    if (sortSelect) {
        sortSelect.addEventListener('change', (e) => {
            applyFilters({ sortBy: e.target.value });
        });
    }
    
    // Search input with debounce
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                searchPetsByQuery(e.target.value);
            }, 300);
        });
    }
    
    // Clear filters button
    const clearBtn = document.getElementById('clear-filters-btn');
    if (clearBtn) {
        clearBtn.addEventListener('click', clearFilters);
    }
    
    // Quick filter buttons
    const featuredBtn = document.getElementById('filter-featured');
    if (featuredBtn) {
        featuredBtn.addEventListener('click', quickFilters.featured);
    }
    
    const urgentBtn = document.getElementById('filter-urgent');
    if (urgentBtn) {
        urgentBtn.addEventListener('click', quickFilters.urgent);
    }
    
    const affordableBtn = document.getElementById('filter-affordable');
    if (affordableBtn) {
        affordableBtn.addEventListener('click', quickFilters.affordable);
    }
}

/**
 * Get current active filters
 * @returns {object}
 */
export function getCurrentFilters() {
    return { ...currentFilters };
}

/**
 * Get filtered pets count
 * @returns {number}
 */
export function getFilteredCount() {
    const filtered = filterPetsLocal(allPets, currentFilters);
    return filtered.length;
}

/**
 * Check if any filters are active
 * @returns {boolean}
 */
export function hasActiveFilters() {
    return Object.values(currentFilters).some(v => 
        v !== '' && v !== null && v !== 'newest'
    );
}

/**
 * Export filter state for analytics or persistence
 * @returns {object}
 */
export function exportFilterState() {
    return {
        filters: { ...currentFilters },
        resultCount: getFilteredCount(),
        timestamp: new Date().toISOString()
    };
}

/**
 * Import filter state
 * @param {object} state
 */
export function importFilterState(state) {
    if (state && state.filters) {
        currentFilters = { ...state.filters };
        applyFilters();
    }
}

/**
 * Simple filter function (backward compatibility)
 */
export function filterPets() {
    const typeFilterElement = document.getElementById('type-filter');
    const priceFilterElement = document.getElementById('price-filter');
    
    const typeFilter = typeFilterElement ? typeFilterElement.value : '';
    const priceFilter = priceFilterElement ? priceFilterElement.value : '';
    
    const filters = { type: typeFilter };
    
    if (priceFilter) {
        const [min, max] = priceFilter.split('-').map(Number);
        filters.priceMin = min;
        filters.priceMax = max;
    }
    
    applyFilters(filters);
}
