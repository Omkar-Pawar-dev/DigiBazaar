const db = require('../config/db');

// --- HELPERS (Keep logic out of the main exports) ---

const calculateTotals = (cart) => {
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    return { total, count };
};

const findCartItemIndex = (cart, productId) => cart.findIndex(p => p.id == productId);

// --- CONTROLLERS ---

// GET: View the Shopping Cart
exports.getCart = (req, res) => {
    const cart = req.session.cart || [];
    const { total } = calculateTotals(cart);

    res.render('pages/cart', { title: 'Cart', cart, total });
};

// POST: Update Cart (AJAX)
exports.updateCart = async (req, res) => {
    const { productId, action } = req.body;
    if (!req.session.cart) req.session.cart = [];

    const cart = req.session.cart;
    const index = findCartItemIndex(cart, productId);
    let newQty = 0;

    try {
        if (index > -1) {
            // Update existing item
            if (action === 'add') cart[index].quantity++;
            else cart[index].quantity--;

            // Remove if quantity hits zero
            if (cart[index].quantity <= 0) {
                cart.splice(index, 1);
            } else {
                newQty = cart[index].quantity;
            }
        } else if (action === 'add') {
            // Add new item from DB
            const [rows] = await db.query('SELECT id, name, price FROM products WHERE id=?', [productId]);
            if (rows.length > 0) {
                cart.push({ ...rows[0], quantity: 1 });
                newQty = 1;
            }
        }

        const { count } = calculateTotals(cart);
        res.json({ success: true, newQty, totalCount: count });
    } catch (err) {
        res.status(500).json({ success: false, error: "Failed to update cart" });
    }
};

// GET: Checkout Page
exports.getCheckout = async (req, res) => {
    try {
        let checkoutItems = [];
        const buyNowId = req.query.buyNow;

        if (buyNowId) {
            const [rows] = await db.query('SELECT * FROM products WHERE id=?', [buyNowId]);
            if (rows.length === 0) return res.redirect('/cart');

            // Setup Buy Now Session
            req.session.cartBackup = req.session.cart || [];
            req.session.isBuyNow = true;
            checkoutItems = [{ ...rows[0], quantity: 1 }];
            req.session.cart = checkoutItems;
        } else {
            checkoutItems = req.session.cart || [];
            req.session.isBuyNow = false;
        }

        if (checkoutItems.length === 0) return res.redirect('/cart');

        const { total } = calculateTotals(checkoutItems);

        res.render('pages/checkout', {
            title: 'Checkout',
            items: checkoutItems,
            total,
            paypalClientId: process.env.PAYPAL_CLIENT_ID
        });
    } catch (err) {
        console.error("Checkout Error:", err);
        res.redirect('/cart');
    }
};

// POST: Payment Success Handshake
exports.postSuccess = async (req, res) => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const cart = req.session.cart;
        const userId = req.session.user.id;
        const finalTotal = parseFloat(req.body.total);

        // 1. Create Order
        const [orderResult] = await connection.query(
            'INSERT INTO orders (user_id, total_price, status, paypal_order_id) VALUES (?, ?, ?, ?)',
            [userId, finalTotal, 'paid', req.body.orderID]
        );
        const orderId = orderResult.insertId;

        // 2. Process Items & Inventory
        for (const item of cart) {
            await connection.query(
                'INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase) VALUES (?, ?, ?, ?)',
                [orderId, item.id, item.quantity, item.price]
            );

            const [updateResult] = await connection.query(
                'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ? AND stock_quantity >= ?',
                [item.quantity, item.id, item.quantity]
            );

            if (updateResult.affectedRows === 0) {
                throw new Error(`Insufficient stock for: ${item.name}`);
            }
        }

        await connection.commit();

        // 3. Cleanup Session
        if (req.session.isBuyNow) {
            req.session.cart = req.session.cartBackup || [];
            delete req.session.cartBackup;
            delete req.session.isBuyNow;
        } else {
            req.session.cart = [];
        }

       res.json({ success: true, orderId: orderId });

    } catch (err) {
        await connection.rollback();
        res.status(500).json({ success: false, error: err.message });
    } finally {
        connection.release();
    }
};

exports.getOrderSuccess = (req, res) => {
    const orderId = req.query.orderId;
    if (!orderId) return res.redirect('/');

    res.render('pages/order_success', {
        title: 'Order Successful',
        orderId
    });
};