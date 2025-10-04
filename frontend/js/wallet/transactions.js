/**
 * Transactions Module
 * Handles transaction history display and filtering
 */

import { fetchTransactionHistory } from './wallet-api.js';
import { formatPrice } from '../ui/formatters.js';

/**
 * Transaction types mapping
 */
const TRANSACTION_TYPES = {
    deposit: { label: 'Nạp tiền', icon: 'arrow-down', color: 'success' },
    withdraw: { label: 'Rút tiền', icon: 'arrow-up', color: 'warning' },
    purchase: { label: 'Mua hàng', icon: 'shopping-cart', color: 'danger' },
    sale: { label: 'Bán hàng', icon: 'dollar-sign', color: 'success' },
    transfer_in: { label: 'Nhận chuyển khoản', icon: 'arrow-down', color: 'success' },
    transfer_out: { label: 'Chuyển khoản', icon: 'arrow-up', color: 'warning' },
    refund: { label: 'Hoàn tiền', icon: 'undo', color: 'info' }
};

/**
 * Load and display all transactions
 */
export async function loadAllTransactions() {
    try {
        const transactions = await fetchTransactionHistory();
        displayTransactionList(transactions);
        updateTransactionStats(transactions);
    } catch (error) {
        console.error('Load transactions error:', error);
        displayTransactionList([]);
    }
}

/**
 * Display transaction list
 * @param {Array} transactions - Array of transactions
 */
export function displayTransactionList(transactions) {
    const container = document.getElementById('all-transactions-list');
    if (!container) return;
    
    if (transactions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-receipt" style="font-size: 3rem; color: #ddd; margin-bottom: 1rem;"></i>
                <p>Chưa có giao dịch nào</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = transactions.map(transaction => 
        createTransactionCard(transaction)
    ).join('');
}

/**
 * Create transaction card HTML
 * @param {Object} transaction - Transaction object
 * @returns {string} HTML string
 */
function createTransactionCard(transaction) {
    const type = TRANSACTION_TYPES[transaction.type] || TRANSACTION_TYPES.purchase;
    const isPositive = transaction.amount > 0;
    const date = new Date(transaction.date || transaction.created_at);
    
    return `
        <div class="transaction-card">
            <div class="transaction-icon ${type.color}">
                <i class="fas fa-${type.icon}"></i>
            </div>
            <div class="transaction-details">
                <div class="transaction-type">${type.label}</div>
                <div class="transaction-description">${transaction.description || 'Không có mô tả'}</div>
                <div class="transaction-date">
                    <i class="far fa-clock"></i>
                    ${date.toLocaleString('vi-VN', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit'
                    })}
                </div>
            </div>
            <div class="transaction-amount ${isPositive ? 'positive' : 'negative'}">
                ${isPositive ? '+' : ''}${formatPrice(Math.abs(transaction.amount))}
            </div>
        </div>
    `;
}

/**
 * Update transaction statistics
 * @param {Array} transactions - Array of transactions
 */
function updateTransactionStats(transactions) {
    const totalIncome = transactions
        .filter(t => t.amount > 0)
        .reduce((sum, t) => sum + t.amount, 0);
    
    const totalExpense = transactions
        .filter(t => t.amount < 0)
        .reduce((sum, t) => sum + Math.abs(t.amount), 0);
    
    const incomeElement = document.getElementById('total-income');
    const expenseElement = document.getElementById('total-expense');
    const countElement = document.getElementById('transaction-count');
    
    if (incomeElement) incomeElement.textContent = formatPrice(totalIncome);
    if (expenseElement) expenseElement.textContent = formatPrice(totalExpense);
    if (countElement) countElement.textContent = transactions.length;
}

/**
 * Filter transactions by type
 * @param {string} type - Transaction type
 */
export async function filterTransactionsByType(type) {
    try {
        const transactions = await fetchTransactionHistory();
        
        const filtered = type === 'all' 
            ? transactions 
            : transactions.filter(t => t.type === type);
        
        displayTransactionList(filtered);
    } catch (error) {
        console.error('Filter transactions error:', error);
    }
}

/**
 * Filter transactions by date range
 * @param {Date} startDate - Start date
 * @param {Date} endDate - End date
 */
export async function filterTransactionsByDateRange(startDate, endDate) {
    try {
        const transactions = await fetchTransactionHistory();
        
        const filtered = transactions.filter(t => {
            const transactionDate = new Date(t.date || t.created_at);
            return transactionDate >= startDate && transactionDate <= endDate;
        });
        
        displayTransactionList(filtered);
    } catch (error) {
        console.error('Filter transactions error:', error);
    }
}

/**
 * Search transactions
 * @param {string} query - Search query
 */
export async function searchTransactions(query) {
    try {
        const transactions = await fetchTransactionHistory();
        
        const filtered = transactions.filter(t => 
            t.description?.toLowerCase().includes(query.toLowerCase())
        );
        
        displayTransactionList(filtered);
    } catch (error) {
        console.error('Search transactions error:', error);
    }
}

/**
 * Export transactions to CSV
 * @param {Array} transactions - Transactions to export
 */
export function exportTransactionsToCSV(transactions) {
    if (!transactions || transactions.length === 0) {
        if (window.showNotification) {
            window.showNotification('Không có giao dịch để xuất', 'warning');
        }
        return;
    }
    
    // CSV header
    let csv = 'Ngày,Loại,Mô tả,Số tiền\n';
    
    // CSV rows
    transactions.forEach(t => {
        const date = new Date(t.date || t.created_at).toLocaleDateString('vi-VN');
        const type = TRANSACTION_TYPES[t.type]?.label || t.type;
        const description = t.description || '';
        const amount = t.amount;
        
        csv += `"${date}","${type}","${description}","${amount}"\n`;
    });
    
    // Create download link
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `transactions_${new Date().getTime()}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    if (window.showNotification) {
        window.showNotification('Đã xuất file CSV', 'success');
    }
}

/**
 * Setup transaction listeners
 */
export function setupTransactionListeners() {
    // Filter by type
    const typeFilters = document.querySelectorAll('[data-filter-type]');
    typeFilters.forEach(filter => {
        filter.addEventListener('click', () => {
            const type = filter.dataset.filterType;
            filterTransactionsByType(type);
        });
    });
    
    // Search
    const searchInput = document.getElementById('transaction-search');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            searchTransactions(e.target.value);
        });
    }
    
    // Export CSV
    const exportBtn = document.getElementById('export-transactions-btn');
    if (exportBtn) {
        exportBtn.addEventListener('click', async () => {
            const transactions = await fetchTransactionHistory();
            exportTransactionsToCSV(transactions);
        });
    }
}
