/**
 * DEBUG AUTH ISSUES
 * Add this to console to debug auth problems
 */

console.log('=== Auth Debug Helper ===');

// 1. Check if forms exist
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');

console.log('Login form:', loginForm);
console.log('Register form:', registerForm);

// 2. Check event listeners
if (loginForm) {
    const listeners = getEventListeners(loginForm);
    console.log('Login form listeners:', listeners);
}

if (registerForm) {
    const listeners = getEventListeners(registerForm);
    console.log('Register form listeners:', listeners);
}

// 3. Monitor form submissions
document.addEventListener('submit', (e) => {
    console.log('Form submitted:', e.target.id, e);
    console.log('preventDefault called:', e.defaultPrevented);
}, true);

// 4. Test API directly
console.log('Testing API...');

// Test register
async function testRegister() {
    try {
        const response = await fetch('https://api.zewk.fun/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: 'Test User',
                email: `test${Date.now()}@example.com`,
                password: '123456'
            })
        });
        const data = await response.json();
        console.log('Register response:', data);
        return data;
    } catch (error) {
        console.error('Register error:', error);
    }
}

// Test login
async function testLogin(email, password) {
    try {
        const response = await fetch('https://api.zewk.fun/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await response.json();
        console.log('Login response:', data);
        return data;
    } catch (error) {
        console.error('Login error:', error);
    }
}

console.log('Functions available:');
console.log('- testRegister()');
console.log('- testLogin(email, password)');
console.log('=== Ready to debug ===');
