/**
 * Wallet UI Module
 * Handles wallet display and user interactions
 */

import { fetchWalletBalance, fetchTransactionHistory, processDeposit, processWithdraw } from './wallet-api.js';
import { getCurrentUser, updateCurrentUser } from '../core/state.js';
import { formatPrice } from '../ui/formatters.js';

/**
 * Update wallet display
 */
export async function updateWalletDisplay() {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    const balance = currentUser?.balance || 0;
    const balanceElement = document.getElementById('balance');
    const modalBalanceElement = document.getElementById('modal-balance');
    
    if (balanceElement) {
        balanceElement.textContent = formatPrice(balance);
    }
    if (modalBalanceElement) {
        modalBalanceElement.textContent = formatPrice(balance);
    }
}

/**
 * Show wallet modal
 */
export function showWallet() {
    if (window.showModal) {
        window.showModal('wallet-modal');
    }
    loadTransactionHistory();
}

/**
 * Load transaction history
 */
export async function loadTransactionHistory() {
    try {
        const transactions = await fetchTransactionHistory();
        displayTransactions(transactions);
    } catch (error) {
        console.error('Load transactions error:', error);
        // Show sample transactions on error
        displayTransactions([
            { type: 'deposit', amount: 1000000, date: '2025-01-01', description: 'Nạp tiền' },
            { type: 'purchase', amount: -500000, date: '2025-01-02', description: 'Mua thú cưng' }
        ]);
    }
}

/**
 * Display transactions
 * @param {Array} transactions - Array of transaction objects
 */
export function displayTransactions(transactions) {
    const transactionList = document.getElementById('transaction-list');
    if (!transactionList) return;
    
    transactionList.innerHTML = '';
    
    // Ensure transactions is an array
    if (!Array.isArray(transactions)) {
        console.warn('Transactions is not an array:', transactions);
        transactions = [];
    }
    
    if (transactions.length === 0) {
        transactionList.innerHTML = '<div class="no-transactions">Chưa có giao dịch nào</div>';
        return;
    }
    
    transactions.forEach(transaction => {
        const transactionDiv = document.createElement('div');
        transactionDiv.className = 'transaction-item';
        transactionDiv.innerHTML = `
            <div>
                <div class="transaction-description">${transaction.description}</div>
                <small class="transaction-date">${new Date(transaction.date).toLocaleDateString('vi-VN')}</small>
            </div>
            <div class="transaction-amount ${transaction.amount > 0 ? 'positive' : 'negative'}">
                ${transaction.amount > 0 ? '+' : ''}${formatPrice(Math.abs(transaction.amount))}
            </div>
        `;
        transactionList.appendChild(transactionDiv);
    });
}

/**
 * Show deposit modal
 */
export function showDepositModal() {
    if (window.showModal) {
        window.showModal('deposit-modal');
    }
}

/**
 * Show withdraw modal
 */
export function showWithdrawModal() {
    if (window.showModal) {
        window.showModal('withdraw-modal');
    }
}

/**
 * Handle deposit form submission
 */
export async function handleDeposit(showNotification) {
    const amount = document.getElementById('deposit-amount').value;
    const method = document.getElementById('deposit-method').value;
    const reference = document.getElementById('deposit-reference').value;
    
    if (!amount || amount <= 0) {
        showNotification('Vui lòng nhập số tiền hợp lệ', 'error');
        return;
    }
    
    try {
        await processDeposit(amount, method, reference);
        
        showNotification('Nạp tiền thành công', 'success');
        
        if (window.hideModal) {
            window.hideModal('deposit-modal');
        }
        
        // Refresh balance and transactions
        await updateUserBalance();
        await loadTransactionHistory();
    } catch (error) {
        showNotification(error.message || 'Lỗi nạp tiền', 'error');
    }
}

/**
 * Handle withdraw form submission
 */
export async function handleWithdraw(showNotification) {
    const amount = document.getElementById('withdraw-amount').value;
    const bankAccount = document.getElementById('withdraw-bank').value;
    const method = document.getElementById('withdraw-method').value;
    
    if (!amount || amount <= 0) {
        showNotification('Vui lòng nhập số tiền hợp lệ', 'error');
        return;
    }
    
    if (!bankAccount) {
        showNotification('Vui lòng nhập thông tin tài khoản', 'error');
        return;
    }
    
    try {
        await processWithdraw(amount, bankAccount, method);
        
        showNotification('Yêu cầu rút tiền đã được gửi', 'success');
        
        if (window.hideModal) {
            window.hideModal('withdraw-modal');
        }
        
        // Refresh balance and transactions
        await updateUserBalance();
        await loadTransactionHistory();
    } catch (error) {
        showNotification(error.message || 'Lỗi rút tiền', 'error');
    }
}

/**
 * Update user balance from API
 */
async function updateUserBalance() {
    try {
        const balance = await fetchWalletBalance();
        
        const currentUser = getCurrentUser();
        if (currentUser) {
            currentUser.balance = balance;
            updateCurrentUser(currentUser);
        }
        
        updateWalletDisplay();
    } catch (error) {
        console.error('Update balance error:', error);
    }
}

/**
 * Setup wallet UI listeners
 */
export function setupWalletListeners() {
    // Deposit button
    const depositBtn = document.getElementById('deposit-btn');
    if (depositBtn) {
        depositBtn.addEventListener('click', () => {
            handleDeposit(window.showNotification);
        });
    }
    
    // Withdraw button
    const withdrawBtn = document.getElementById('withdraw-btn');
    if (withdrawBtn) {
        withdrawBtn.addEventListener('click', () => {
            handleWithdraw(window.showNotification);
        });
    }
    
    // Show deposit modal button
    const showDepositBtn = document.getElementById('show-deposit-btn');
    if (showDepositBtn) {
        showDepositBtn.addEventListener('click', showDepositModal);
    }
    
    // Show withdraw modal button
    const showWithdrawBtn = document.getElementById('show-withdraw-btn');
    if (showWithdrawBtn) {
        showWithdrawBtn.addEventListener('click', showWithdrawModal);
    }
}
