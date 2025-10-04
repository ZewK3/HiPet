// ==============================================
// WALLET ROUTES - Balance & Transactions
// ==============================================

import { getDB } from '../utils/globals.js';
import { verifyJWTFromRequest } from '../utils/jwt.js';
import { 
    successResponse, 
    errorResponse, 
    unauthorizedResponse, 
    forbiddenResponse,
    notFoundResponse,
    serverErrorResponse 
} from '../utils/responses.js';

export async function handleWallet(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 3 && segments[2] === 'balance') {
            return await getBalance(request);
        } else if (segments.length === 3 && segments[2] === 'transactions') {
            return await getTransactions(request);
        }
    } else if (method === 'POST') {
        if (segments.length === 3 && segments[2] === 'deposit') {
            return await deposit(request);
        } else if (segments.length === 3 && segments[2] === 'withdraw') {
            return await withdraw(request);
        } else if (segments.length === 3 && segments[2] === 'transfer') {
            return await transferMoney(request);
        }
    }

    return errorResponse('Wallet endpoint not found', 404);
}

/**
 * Get user balance
 */
async function getBalance(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        const user = await db.prepare(`
            SELECT balance FROM users WHERE uuid = ?
        `).bind(userData.uuid).first();

        if (!user) {
            return notFoundResponse('Không tìm thấy người dùng');
        }

        return successResponse({ 
            balance: user.balance || 0 
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy số dư');
    }
}

/**
 * Get wallet transactions
 */
async function getTransactions(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const type = url.searchParams.get('type'); // deposit, withdraw, transfer_in, transfer_out

        const offset = (page - 1) * limit;
        const db = getDB();

        let query = `
            SELECT wt.*, 
                   u_from.name as from_user_name,
                   u_to.name as to_user_name
            FROM wallet_transactions wt
            LEFT JOIN users u_from ON wt.from_user_uuid = u_from.uuid
            LEFT JOIN users u_to ON wt.to_user_uuid = u_to.uuid
            WHERE (wt.from_user_uuid = ? OR wt.to_user_uuid = ?)
        `;

        const params = [userData.uuid, userData.uuid];

        if (type) {
            query += ` AND wt.transaction_type = ?`;
            params.push(type);
        }

        query += ` ORDER BY wt.created_at DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const transactionsResult = await db.prepare(query).bind(...params).all();
        const transactions = transactionsResult.results || [];

        // Get total count
        let countQuery = `
            SELECT COUNT(*) as total 
            FROM wallet_transactions 
            WHERE (from_user_uuid = ? OR to_user_uuid = ?)
        `;
        const countParams = [userData.uuid, userData.uuid];

        if (type) {
            countQuery += ` AND transaction_type = ?`;
            countParams.push(type);
        }

        const countResult = await db.prepare(countQuery).bind(...countParams).first();
        const total = countResult.total || 0;

        return successResponse({
            transactions,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy lịch sử giao dịch');
    }
}

/**
 * Deposit money
 */
async function deposit(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const data = await request.json();
        const { amount, payment_method = 'bank_transfer' } = data;

        if (!amount || amount <= 0) {
            return errorResponse('Số tiền không hợp lệ', 400);
        }

        const db = getDB();

        // Begin transaction
        // Update user balance
        await db.prepare(`
            UPDATE users SET balance = balance + ? WHERE uuid = ?
        `).bind(amount, userData.uuid).run();

        // Record transaction
        const transaction = await db.prepare(`
            INSERT INTO wallet_transactions (to_user_uuid, amount, transaction_type, status, payment_method)
            VALUES (?, ?, 'deposit', 'completed', ?)
            RETURNING uuid, amount, transaction_type, status, created_at
        `).bind(userData.uuid, amount, payment_method).first();

        // Get updated balance
        const user = await db.prepare(`
            SELECT balance FROM users WHERE uuid = ?
        `).bind(userData.uuid).first();

        return successResponse({ 
            transaction,
            new_balance: user.balance 
        }, 'Nạp tiền thành công', 201);

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi nạp tiền');
    }
}

/**
 * Withdraw money
 */
async function withdraw(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const data = await request.json();
        const { amount, bank_info } = data;

        if (!amount || amount <= 0) {
            return errorResponse('Số tiền không hợp lệ', 400);
        }

        const db = getDB();

        // Check balance
        const user = await db.prepare(`
            SELECT balance FROM users WHERE uuid = ?
        `).bind(userData.uuid).first();

        if (!user || user.balance < amount) {
            return errorResponse('Số dư không đủ', 400);
        }

        // Update user balance
        await db.prepare(`
            UPDATE users SET balance = balance - ? WHERE uuid = ?
        `).bind(amount, userData.uuid).run();

        // Record transaction
        const transaction = await db.prepare(`
            INSERT INTO wallet_transactions (from_user_uuid, amount, transaction_type, status, notes)
            VALUES (?, ?, 'withdraw', 'pending', ?)
            RETURNING uuid, amount, transaction_type, status, created_at
        `).bind(userData.uuid, amount, bank_info || null).first();

        // Get updated balance
        const updatedUser = await db.prepare(`
            SELECT balance FROM users WHERE uuid = ?
        `).bind(userData.uuid).first();

        return successResponse({ 
            transaction,
            new_balance: updatedUser.balance 
        }, 'Yêu cầu rút tiền thành công', 201);

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi rút tiền');
    }
}

/**
 * Transfer money to another user
 */
async function transferMoney(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const data = await request.json();
        const { to_user_uuid, amount, notes } = data;

        if (!to_user_uuid) {
            return errorResponse('Thiếu thông tin người nhận', 400);
        }

        if (!amount || amount <= 0) {
            return errorResponse('Số tiền không hợp lệ', 400);
        }

        if (to_user_uuid === userData.uuid) {
            return errorResponse('Không thể chuyển tiền cho chính mình', 400);
        }

        const db = getDB();

        // Check sender balance
        const sender = await db.prepare(`
            SELECT balance FROM users WHERE uuid = ?
        `).bind(userData.uuid).first();

        if (!sender || sender.balance < amount) {
            return errorResponse('Số dư không đủ', 400);
        }

        // Check receiver exists
        const receiver = await db.prepare(`
            SELECT uuid FROM users WHERE uuid = ?
        `).bind(to_user_uuid).first();

        if (!receiver) {
            return notFoundResponse('Không tìm thấy người nhận');
        }

        // Deduct from sender
        await db.prepare(`
            UPDATE users SET balance = balance - ? WHERE uuid = ?
        `).bind(amount, userData.uuid).run();

        // Add to receiver
        await db.prepare(`
            UPDATE users SET balance = balance + ? WHERE uuid = ?
        `).bind(amount, to_user_uuid).run();

        // Record transaction
        const transaction = await db.prepare(`
            INSERT INTO wallet_transactions (from_user_uuid, to_user_uuid, amount, transaction_type, status, notes)
            VALUES (?, ?, ?, 'transfer', 'completed', ?)
            RETURNING uuid, amount, transaction_type, status, created_at
        `).bind(userData.uuid, to_user_uuid, amount, notes || null).first();

        // Get updated balance
        const updatedSender = await db.prepare(`
            SELECT balance FROM users WHERE uuid = ?
        `).bind(userData.uuid).first();

        return successResponse({ 
            transaction,
            new_balance: updatedSender.balance 
        }, 'Chuyển tiền thành công', 201);

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi chuyển tiền');
    }
}
