// ==============================================
// PETS ROUTES AGGREGATOR
// Combines GET queries and mutations
// ==============================================

// @ts-nocheck
import { getPets, getPetByUuid, getFeaturedPets, getRecentPets, getPetImages } from './pets-get.js';
import { createPet, updatePet, deletePet, toggleFavorite, incrementViewCount } from './pets-mutations.js';
import { errorResponse } from '../utils/responses.js';

/**
 * Main pets route handler
 * @param {Request} request 
 * @param {string} path 
 * @param {string} method 
 */
export async function handlePets(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 2) { // /api/pets
            return await getPets(request);
        } else if (segments.length === 3) {
            const identifier = segments[2];
            if (identifier === 'featured') {
                return await getFeaturedPets(request);
            } else if (identifier === 'recent') {
                return await getRecentPets(request);
            } else {
                return await getPetByUuid(request, identifier);
            }
        } else if (segments.length === 4 && segments[3] === 'images') {
            return await getPetImages(segments[2]);
        }
    } else if (method === 'POST') {
        if (segments.length === 2) { // /api/pets
            return await createPet(request);
        } else if (segments.length === 4) {
            if (segments[3] === 'favorite') {
                return await toggleFavorite(request, segments[2]);
            } else if (segments[3] === 'view') {
                return await incrementViewCount(segments[2]);
            }
        }
    } else if (method === 'PUT' || method === 'PATCH') {
        if (segments.length === 3) {
            return await updatePet(request, segments[2]);
        }
    } else if (method === 'DELETE') {
        if (segments.length === 3) {
            return await deletePet(request, segments[2]);
        }
    }

    return errorResponse('Pets endpoint not found', 404);
}
