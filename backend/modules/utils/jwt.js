// ==============================================
// JWT UTILITIES
// ==============================================

import { getJWTSecret } from './globals.js';

/**
 * Generate JWT token
 */
export async function generateJWT(payload) {
    const header = {
        alg: 'HS256',
        typ: 'JWT'
    };

    const now = Math.floor(Date.now() / 1000);
    const jwtPayload = {
        ...payload,
        iat: now,
        exp: now + 7 * 24 * 60 * 60 // 7 days
    };

    const encodedHeader = btoa(JSON.stringify(header))
        .replace(/[+/]/g, char => char === '+' ? '-' : '_')
        .replace(/=/g, '');
    
    const encodedPayload = btoa(JSON.stringify(jwtPayload))
        .replace(/[+/]/g, char => char === '+' ? '-' : '_')
        .replace(/=/g, '');

    const signatureInput = `${encodedHeader}.${encodedPayload}`;
    
    const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(getJWTSecret()),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    );

    const signature = await crypto.subtle.sign(
        'HMAC', 
        key, 
        new TextEncoder().encode(signatureInput)
    );
    
    const encodedSignature = btoa(String.fromCharCode(...new Uint8Array(signature)))
        .replace(/[+/]/g, char => char === '+' ? '-' : '_')
        .replace(/=/g, '');

    return `${signatureInput}.${encodedSignature}`;
}

/**
 * Verify JWT token
 */
export async function verifyJWT(token) {
    try {
        const [encodedHeader, encodedPayload, encodedSignature] = token.split('.');

        if (!encodedHeader || !encodedPayload || !encodedSignature) {
            return null;
        }

        const signatureInput = `${encodedHeader}.${encodedPayload}`;
        
        const key = await crypto.subtle.importKey(
            'raw',
            new TextEncoder().encode(getJWTSecret()),
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['verify']
        );

        const signature = Uint8Array.from(
            atob(encodedSignature.replace(/-/g, '+').replace(/_/g, '/')),
            c => c.charCodeAt(0)
        );

        const isValid = await crypto.subtle.verify(
            'HMAC',
            key,
            signature,
            new TextEncoder().encode(signatureInput)
        );

        if (!isValid) {
            return null;
        }

        const payload = JSON.parse(
            atob(encodedPayload.replace(/-/g, '+').replace(/_/g, '/'))
        );

        // Check expiration
        const now = Math.floor(Date.now() / 1000);
        if (payload.exp && payload.exp < now) {
            return null;
        }

        return payload;
    } catch (error) {
        console.error('JWT verification error:', error);
        return null;
    }
}

/**
 * Verify JWT from request Authorization header
 */
export async function verifyJWTFromRequest(request) {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null;
    }

    const token = authHeader.substring(7);
    return await verifyJWT(token);
}
