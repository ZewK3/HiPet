// ==============================================
// RESPONSE UTILITIES
// ==============================================

/**
 * Success response
 */
export function successResponse(data, message = 'Success', status = 200) {
    return new Response(JSON.stringify({
        success: true,
        message,
        ...data
    }), {
        status,
        headers: { 'Content-Type': 'application/json' }
    });
}

/**
 * Error response
 */
export function errorResponse(message, status = 400, details = null) {
    return new Response(JSON.stringify({
        success: false,
        message,
        ...(details && { details })
    }), {
        status,
        headers: { 'Content-Type': 'application/json' }
    });
}

/**
 * Unauthorized response
 */
export function unauthorizedResponse(message = 'Unauthorized') {
    return errorResponse(message, 401);
}

/**
 * Forbidden response
 */
export function forbiddenResponse(message = 'Forbidden') {
    return errorResponse(message, 403);
}

/**
 * Not found response
 */
export function notFoundResponse(message = 'Not found') {
    return errorResponse(message, 404);
}

/**
 * Internal server error response
 */
export function serverErrorResponse(error, message = 'Internal server error') {
    console.error('Server error:', error);
    return errorResponse(message, 500, error.message);
}
