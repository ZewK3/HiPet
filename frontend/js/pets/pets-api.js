/**
 * Pets API Module
 * Handles all pet-related API calls
 */

import { API_BASE } from '../core/config.js';
import { apiCache } from '../core/cache.js';

/**
 * Fetch all pets
 * @returns {Promise<Array>}
 */
export async function fetchAllPets() {
    try {
        // Try to get from cache first
        const cacheKey = 'pets_all';
        let petsData = apiCache.get(cacheKey);
        
        if (!petsData) {
            console.log('Fetching pets from:', `${API_BASE}/api/pets`);
            const response = await fetch(`${API_BASE}/api/pets`);
            
            console.log('Response status:', response.status);
            
            if (response.ok) {
                const data = await response.json();
                console.log('Pets data received:', data);
                petsData = data.pets || data || [];
                
                // Cache for 5 minutes
                apiCache.set(cacheKey, petsData);
            } else {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
        } else {
            console.log('Using cached pets data');
        }

        return petsData;
    } catch (error) {
        console.error('Fetch pets error:', error);
        throw error;
    }
}

/**
 * Fetch featured pets
 * @param {number} limit - Maximum number of pets to fetch
 * @returns {Promise<Array>}
 */
export async function fetchFeaturedPets(limit = 10) {
    try {
        const cacheKey = `pets_featured_${limit}`;
        let featuredPets = apiCache.get(cacheKey);
        
        if (!featuredPets) {
            const response = await fetch(`${API_BASE}/api/pets/featured?limit=${limit}`, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                // If featured endpoint fails, fallback to regular pets
                console.warn(`Featured pets endpoint failed (${response.status}), falling back to regular pets`);
                const fallbackResponse = await fetch(`${API_BASE}/api/pets?limit=${limit}`, {
                    headers: {
                        'Content-Type': 'application/json'
                    }
                });
                
                if (fallbackResponse.ok) {
                    const fallbackData = await fallbackResponse.json();
                    featuredPets = fallbackData.pets || [];
                } else {
                    featuredPets = [];
                }
            } else {
                const data = await response.json();
                featuredPets = data.pets || [];
            }
            
            // Cache for 10 minutes (featured pets change less frequently)
            apiCache.set(cacheKey, featuredPets, 10 * 60 * 1000);
        }

        return featuredPets;
    } catch (error) {
        console.error('Error fetching featured pets:', error);
        return [];
    }
}

/**
 * Fetch recent pets
 * @param {number} limit - Maximum number of pets to fetch
 * @returns {Promise<Array>}
 */
export async function fetchRecentPets(limit = 10) {
    try {
        const cacheKey = `pets_recent_${limit}`;
        let recentPets = apiCache.get(cacheKey);
        
        if (!recentPets) {
            const response = await fetch(`${API_BASE}/api/pets/recent?limit=${limit}`, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            recentPets = data.pets || [];
            
            // Cache for 5 minutes
            apiCache.set(cacheKey, recentPets);
        }

        return recentPets;
    } catch (error) {
        console.error('Error fetching recent pets:', error);
        return [];
    }
}

/**
 * Fetch single pet by ID
 * @param {number|string} petId
 * @returns {Promise<object>}
 */
export async function fetchPetById(petId) {
    try {
        // Check cache first
        const cachedPet = apiCache.getPet(petId);
        if (cachedPet) {
            return cachedPet;
        }

        const response = await fetch(`${API_BASE}/api/pets/${petId}`, {
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        const pet = data.pet || data;
        
        // Cache the pet data
        apiCache.cachePet(petId, pet);
        
        return pet;
    } catch (error) {
        console.error('Error fetching pet:', error);
        throw error;
    }
}

/**
 * Create new pet listing
 * @param {FormData} petData - Pet data including images
 * @param {string} authToken - Authentication token
 * @returns {Promise<{success: boolean, pet?: object, message?: string}>}
 */
export async function createPet(petData, authToken) {
    try {
        const response = await fetch(`${API_BASE}/api/pets`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`
                // Don't set Content-Type for FormData - browser will set it automatically
            },
            body: petData
        });
        
        if (response.ok) {
            const result = await response.json();
            
            // Invalidate pets cache
            apiCache.delete('pets_all');
            
            return {
                success: true,
                pet: result.pet,
                needsModeration: result.pet && result.pet.status === 'pending'
            };
        } else {
            const errorData = await response.json();
            console.error('Pet creation failed:', response.status, errorData);
            return {
                success: false,
                message: errorData.message || `Không thể đăng tin (${response.status})`
            };
        }
    } catch (error) {
        console.error('Add pet error:', error);
        return {
            success: false,
            message: 'Có lỗi xảy ra khi đăng tin. Vui lòng thử lại.'
        };
    }
}

/**
 * Update pet listing
 * @param {number|string} petId
 * @param {object} petData - Updated pet data
 * @param {string} authToken - Authentication token
 * @returns {Promise<{success: boolean, pet?: object, message?: string}>}
 */
export async function updatePet(petId, petData, authToken) {
    try {
        const response = await fetch(`${API_BASE}/api/pets/${petId}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(petData)
        });
        
        if (response.ok) {
            const result = await response.json();
            
            // Invalidate cache
            apiCache.delete('pets_all');
            apiCache.delete(`pet-${petId}`);
            
            return {
                success: true,
                pet: result.pet
            };
        } else {
            const errorData = await response.json();
            return {
                success: false,
                message: errorData.message || 'Không thể cập nhật thú cưng'
            };
        }
    } catch (error) {
        console.error('Update pet error:', error);
        return {
            success: false,
            message: 'Có lỗi xảy ra khi cập nhật'
        };
    }
}

/**
 * Delete pet listing
 * @param {number|string} petId
 * @param {string} authToken - Authentication token
 * @returns {Promise<{success: boolean, message?: string}>}
 */
export async function deletePet(petId, authToken) {
    try {
        const response = await fetch(`${API_BASE}/api/pets/${petId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (response.ok) {
            // Invalidate cache
            apiCache.delete('pets_all');
            apiCache.delete(`pet-${petId}`);
            
            return { success: true };
        } else {
            const errorData = await response.json();
            return {
                success: false,
                message: errorData.message || 'Không thể xóa thú cưng'
            };
        }
    } catch (error) {
        console.error('Delete pet error:', error);
        return {
            success: false,
            message: 'Có lỗi xảy ra khi xóa'
        };
    }
}

/**
 * Toggle favorite status for a pet
 * @param {number|string} petId
 * @param {string} authToken - Authentication token
 * @returns {Promise<{success: boolean, is_favorited?: boolean, message?: string}>}
 */
export async function toggleFavoritePet(petId, authToken) {
    try {
        const response = await fetch(`${API_BASE}/api/pets/${petId}/favorite`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            
            // Invalidate cache
            apiCache.delete(`pet-${petId}`);
            
            return {
                success: true,
                is_favorited: data.is_favorited
            };
        } else {
            return {
                success: false,
                message: 'Không thể cập nhật trạng thái yêu thích'
            };
        }
    } catch (error) {
        console.error('Toggle favorite error:', error);
        return {
            success: false,
            message: 'Có lỗi xảy ra'
        };
    }
}

/**
 * Search pets
 * @param {string} query - Search query
 * @param {object} filters - Additional filters
 * @returns {Promise<Array>}
 */
export async function searchPets(query, filters = {}) {
    try {
        const params = new URLSearchParams({ q: query, ...filters });
        const response = await fetch(`${API_BASE}/api/pets/search?${params}`, {
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        return data.pets || [];
    } catch (error) {
        console.error('Search pets error:', error);
        return [];
    }
}

/**
 * Filter pets by criteria
 * @param {Array} pets - Array of pets to filter
 * @param {object} filters - Filter criteria
 * @returns {Array}
 */
export function filterPetsLocal(pets, filters = {}) {
    if (!Array.isArray(pets)) {
        console.warn('Pets array not available');
        return [];
    }
    
    let filteredPets = [...pets];
    
    // Filter by type
    if (filters.type) {
        filteredPets = filteredPets.filter(pet => pet.type === filters.type);
    }
    
    // Filter by price range
    if (filters.priceMin !== undefined || filters.priceMax !== undefined) {
        filteredPets = filteredPets.filter(pet => {
            const price = pet.price || 0;
            const min = filters.priceMin !== undefined ? filters.priceMin : 0;
            const max = filters.priceMax !== undefined ? filters.priceMax : Infinity;
            return price >= min && price <= max;
        });
    }
    
    // Filter by location
    if (filters.location) {
        filteredPets = filteredPets.filter(pet => 
            pet.location && pet.location.includes(filters.location)
        );
    }
    
    // Filter by species/breed
    if (filters.species) {
        filteredPets = filteredPets.filter(pet => 
            pet.species === filters.species || pet.breed === filters.species
        );
    }
    
    return filteredPets;
}
