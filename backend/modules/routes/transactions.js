// ==============================================
// TRANSACTIONS ROUTES - Buy/Sell Orders
// ==============================================

import { getDB } from '../utils/globals.js';
import { verifyJWTFromRequest } from '../utils/jwt.js';
import { 
    successResponse, 
    errorResponse, 
    unauthorizedResponse, 
    notFoundResponse,
    serverErrorResponse 
} from '../utils/responses.js';

export async function handleTransactions(request, path, method) {
    const segments = path.split('/').filter(Boolean);
    
    if (method === 'GET') {
        if (segments.length === 2) {
            return await getTransactions(request);
        } else if (segments.length === 3) {
            return await getTransaction(segments[2]);
        }
    } else if (method === 'POST') {
        if (segments.length === 2) {
            return await createTransaction(request);
        } else if (segments.length === 4 && segments[3] === 'complete') {
            return await completeTransaction(request, segments[2]);
        } else if (segments.length === 4 && segments[3] === 'cancel') {
            return await cancelTransaction(request, segments[2]);
        }
    }

    return errorResponse('Transactions endpoint not found', 404);
}

/**
 * Get transactions (buy/sell history)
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
        const status = url.searchParams.get('status');
        const type = url.searchParams.get('type'); // buyer, seller

        const offset = (page - 1) * limit;
        const db = getDB();

        let query = `
            SELECT t.*, 
                   p.name as pet_name, p.species as pet_species,
                   buyer.name as buyer_name, buyer.phone as buyer_phone,
                   seller.name as seller_name, seller.phone as seller_phone
            FROM transactions t
            JOIN pets p ON t.pet_uuid = p.uuid
            JOIN users buyer ON t.buyer_uuid = buyer.uuid
            JOIN users seller ON t.seller_uuid = seller.uuid
            WHERE (t.buyer_uuid = ? OR t.seller_uuid = ?)
        `;

        const params = [userData.uuid, userData.uuid];

        if (status) {
            query += ` AND t.status = ?`;
            params.push(status);
        }

        if (type === 'buyer') {
            query += ` AND t.buyer_uuid = ?`;
            params.push(userData.uuid);
        } else if (type === 'seller') {
            query += ` AND t.seller_uuid = ?`;
            params.push(userData.uuid);
        }

        query += ` ORDER BY t.created_at DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const transactionsResult = await db.prepare(query).bind(...params).all();
        const transactions = transactionsResult.results || [];

        // Get total count
        let countQuery = `
            SELECT COUNT(*) as total 
            FROM transactions 
            WHERE (buyer_uuid = ? OR seller_uuid = ?)
        `;
        const countParams = [userData.uuid, userData.uuid];

        if (status) {
            countQuery += ` AND status = ?`;
            countParams.push(status);
        }

        if (type === 'buyer') {
            countQuery += ` AND buyer_uuid = ?`;
            countParams.push(userData.uuid);
        } else if (type === 'seller') {
            countQuery += ` AND seller_uuid = ?`;
            countParams.push(userData.uuid);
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
 * Get single transaction
 */
async function getTransaction(transactionUuid) {
    try {
        const db = getDB();

        const transaction = await db.prepare(`
            SELECT t.*, 
                   p.name as pet_name, p.species as pet_species, p.breed as pet_breed,
                   buyer.name as buyer_name, buyer.phone as buyer_phone, buyer.address as buyer_address,
                   seller.name as seller_name, seller.phone as seller_phone, seller.address as seller_address
            FROM transactions t
            JOIN pets p ON t.pet_uuid = p.uuid
            JOIN users buyer ON t.buyer_uuid = buyer.uuid
            JOIN users seller ON t.seller_uuid = seller.uuid
            WHERE t.uuid = ?
        `).bind(transactionUuid).first();

        if (!transaction) {
            return notFoundResponse('Không tìm thấy giao dịch');
        }

        return successResponse({ transaction });

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi lấy thông tin giao dịch');
    }
}

/**
 * Create transaction (buy pet)
 */
async function createTransaction(request) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const data = await request.json();
        const { pet_uuid, payment_method = 'wallet' } = data;

        if (!pet_uuid) {
            return errorResponse('Thiếu thông tin thú cưng', 400);
        }

        const db = getDB();

        // Get pet info
        const pet = await db.prepare(`
            SELECT uuid, user_uuid, price, status FROM pets WHERE uuid = ?
        `).bind(pet_uuid).first();

        if (!pet) {
            return notFoundResponse('Không tìm thấy thú cưng');
        }

        if (pet.status !== 'available') {
            return errorResponse('Thú cưng không còn sẵn có', 400);
        }

        if (pet.user_uuid === userData.uuid) {
            return errorResponse('Bạn không thể mua thú cưng của chính mình', 400);
        }

        // Check buyer balance if using wallet
        if (payment_method === 'wallet') {
            const buyer = await db.prepare(`
                SELECT balance FROM users WHERE uuid = ?
            `).bind(userData.uuid).first();

            if (!buyer || buyer.balance < pet.price) {
                return errorResponse('Số dư không đủ', 400);
            }
        }

        // Create transaction
        const transaction = await db.prepare(`
            INSERT INTO transactions (pet_uuid, buyer_uuid, seller_uuid, amount, payment_method, status)
            VALUES (?, ?, ?, ?, ?, 'pending')
            RETURNING uuid, pet_uuid, buyer_uuid, seller_uuid, amount, payment_method, status, created_at
        `).bind(pet_uuid, userData.uuid, pet.user_uuid, pet.price, payment_method).first();

        // If wallet payment, deduct from buyer immediately
        if (payment_method === 'wallet') {
            await db.prepare(`
                UPDATE users SET balance = balance - ? WHERE uuid = ?
            `).bind(pet.price, userData.uuid).run();

            // Record wallet transaction
            await db.prepare(`
                INSERT INTO wallet_transactions (from_user_uuid, amount, transaction_type, status, notes)
                VALUES (?, ?, 'purchase', 'completed', ?)
            `).bind(userData.uuid, pet.price, `Mua thú cưng ${pet_uuid}`).run();
        }

        // Update pet status
        await db.prepare(`
            UPDATE pets SET status = 'pending' WHERE uuid = ?
        `).bind(pet_uuid).run();

        return successResponse({ 
            transaction 
        }, 'Đặt mua thành công', 201);

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi tạo giao dịch');
    }
}

/**
 * Complete transaction (seller confirms)
 */
async function completeTransaction(request, transactionUuid) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        // Get transaction
        const transaction = await db.prepare(`
            SELECT t.*, p.user_uuid as pet_owner_uuid
            FROM transactions t
            JOIN pets p ON t.pet_uuid = p.uuid
            WHERE t.uuid = ?
        `).bind(transactionUuid).first();

        if (!transaction) {
            return notFoundResponse('Không tìm thấy giao dịch');
        }

        // Only seller can complete
        if (transaction.seller_uuid !== userData.uuid) {
            return errorResponse('Chỉ người bán mới có thể xác nhận giao dịch', 403);
        }

        if (transaction.status !== 'pending') {
            return errorResponse('Giao dịch không ở trạng thái chờ xử lý', 400);
        }

        // Update transaction status
        await db.prepare(`
            UPDATE transactions 
            SET status = 'completed', completed_at = CURRENT_TIMESTAMP
            WHERE uuid = ?
        `).bind(transactionUuid).run();

        // Update pet status
        await db.prepare(`
            UPDATE pets SET status = 'sold' WHERE uuid = ?
        `).bind(transaction.pet_uuid).run();

        // Transfer money to seller
        await db.prepare(`
            UPDATE users SET balance = balance + ? WHERE uuid = ?
        `).bind(transaction.amount, transaction.seller_uuid).run();

        // Record wallet transaction for seller
        await db.prepare(`
            INSERT INTO wallet_transactions (to_user_uuid, amount, transaction_type, status, notes)
            VALUES (?, ?, 'sale', 'completed', ?)
        `).bind(transaction.seller_uuid, transaction.amount, `Bán thú cưng ${transaction.pet_uuid}`).run();

        return successResponse(null, 'Hoàn tất giao dịch thành công');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi hoàn tất giao dịch');
    }
}

/**
 * Cancel transaction
 */
async function cancelTransaction(request, transactionUuid) {
    try {
        const userData = await verifyJWTFromRequest(request);
        if (!userData) {
            return unauthorizedResponse();
        }

        const db = getDB();

        // Get transaction
        const transaction = await db.prepare(`
            SELECT * FROM transactions WHERE uuid = ?
        `).bind(transactionUuid).first();

        if (!transaction) {
            return notFoundResponse('Không tìm thấy giao dịch');
        }

        // Both buyer and seller can cancel
        if (transaction.buyer_uuid !== userData.uuid && transaction.seller_uuid !== userData.uuid) {
            return errorResponse('Bạn không có quyền hủy giao dịch này', 403);
        }

        if (transaction.status !== 'pending') {
            return errorResponse('Chỉ có thể hủy giao dịch đang chờ xử lý', 400);
        }

        // Update transaction status
        await db.prepare(`
            UPDATE transactions 
            SET status = 'cancelled', completed_at = CURRENT_TIMESTAMP
            WHERE uuid = ?
        `).bind(transactionUuid).run();

        // Refund buyer if paid with wallet
        if (transaction.payment_method === 'wallet') {
            await db.prepare(`
                UPDATE users SET balance = balance + ? WHERE uuid = ?
            `).bind(transaction.amount, transaction.buyer_uuid).run();

            // Record refund
            await db.prepare(`
                INSERT INTO wallet_transactions (to_user_uuid, amount, transaction_type, status, notes)
                VALUES (?, ?, 'refund', 'completed', ?)
            `).bind(transaction.buyer_uuid, transaction.amount, `Hoàn tiền giao dịch ${transactionUuid}`).run();
        }

        // Update pet status back to available
        await db.prepare(`
            UPDATE pets SET status = 'available' WHERE uuid = ?
        `).bind(transaction.pet_uuid).run();

        return successResponse(null, 'Hủy giao dịch thành công');

    } catch (error) {
        return serverErrorResponse(error, 'Có lỗi xảy ra khi hủy giao dịch');
    }
}
