/**
 * Wallet API Module
 * Handles wallet-related API calls
 */

import { API_BASE } from '../core/config.js';

/**
 * Fetch transaction history
 * @returns {Promise<Array>} Array of transactions
 */
export async function fetchTransactionHistory() {
    try {
        const response = await fetch(`${API_BASE}/api/wallet/transactions`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            // Ensure we have an array of transactions
            return Array.isArray(data) ? data : (data.transactions || []);
        } else {
            throw new Error('Failed to load transactions');
        }
    } catch (error) {
        console.error('Fetch transactions error:', error);
        throw error;
    }
}

/**
 * Process deposit request
 * @param {number} amount - Deposit amount
 * @param {string} method - Payment method
 * @param {string} reference - Payment reference
 * @returns {Promise<Object>} Deposit result
 */
export async function processDeposit(amount, method, reference) {
    try {
        const response = await fetch(`${API_BASE}/api/wallet/deposit`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify({
                amount: parseInt(amount),
                method: method,
                reference: reference
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            return result;
        } else {
            throw new Error(result.message || 'Deposit failed');
        }
    } catch (error) {
        console.error('Deposit error:', error);
        throw error;
    }
}

/**
 * Process withdraw request
 * @param {number} amount - Withdraw amount
 * @param {string} bankAccount - Bank account info
 * @param {string} method - Payment method
 * @returns {Promise<Object>} Withdraw result
 */
export async function processWithdraw(amount, bankAccount, method) {
    try {
        const response = await fetch(`${API_BASE}/api/wallet/withdraw`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify({
                amount: parseInt(amount),
                bankAccount: bankAccount,
                method: method
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            return result;
        } else {
            throw new Error(result.message || 'Withdraw failed');
        }
    } catch (error) {
        console.error('Withdraw error:', error);
        throw error;
    }
}

/**
 * Get wallet balance
 * @returns {Promise<number>} Current balance
 */
export async function fetchWalletBalance() {
    try {
        const response = await fetch(`${API_BASE}/api/wallet/balance`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            return data.balance || 0;
        } else {
            throw new Error('Failed to fetch balance');
        }
    } catch (error) {
        console.error('Fetch balance error:', error);
        return 0;
    }
}

/**
 * Transfer money to another user
 * @param {string} recipientId - Recipient user ID
 * @param {number} amount - Transfer amount
 * @param {string} note - Transfer note
 * @returns {Promise<Object>} Transfer result
 */
export async function transferMoney(recipientId, amount, note) {
    try {
        const response = await fetch(`${API_BASE}/api/wallet/transfer`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify({
                recipient_id: recipientId,
                amount: parseInt(amount),
                note: note
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            return result;
        } else {
            throw new Error(result.message || 'Transfer failed');
        }
    } catch (error) {
        console.error('Transfer error:', error);
        throw error;
    }
}
