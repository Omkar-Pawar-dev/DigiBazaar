const db = require('../config/db');

// --- HELPER FUNCTIONS ---

/**
 * Transforms flat SQL rows into a nested object structure for orders.
 */
const formatOrderHistory = (rows) => {
    const orders = {};
    rows.forEach(row => {
        if (!orders[row.order_id]) {
            orders[row.order_id] = {
                id: row.order_id,
                total: row.total_price,
                status: row.status,
                date: row.created_at,
                paypalId: row.paypal_order_id,
                items: []
            };
        }
        orders[row.order_id].items.push({
            name: row.product_name,
            qty: row.quantity,
            price: row.price_at_purchase
        });
    });
    return Object.values(orders);
};

// --- CONTROLLER ACTIONS ---

// GET: Display User Profile and Order History
exports.getProfile = async (req, res) => {
    try {
        const userId = req.session.user.id;

        // Run queries in parallel for better performance
        const [userResult, orderResult] = await Promise.all([
            db.query('SELECT name, email FROM users WHERE id = ?', [userId]),
            db.query(`
                SELECT 
                    o.id AS order_id, o.total_price, o.status, o.created_at, o.paypal_order_id,
                    oi.quantity, oi.price_at_purchase,
                    p.name AS product_name
                FROM orders o
                JOIN order_items oi ON o.id = oi.order_id
                JOIN products p ON oi.product_id = p.id
                WHERE o.user_id = ? 
                ORDER BY o.created_at DESC
            `, [userId])
        ]);

        res.render('pages/profile', { 
            title: 'My Profile', 
            profile: userResult[0][0], 
            orders: formatOrderHistory(orderResult[0]), 
            status: req.query.status 
        });
    } catch (err) {
        console.error("Profile Error:", err);
        res.status(500).send("Error loading profile");
    }
};

// POST: Update User Information
exports.updateProfile = async (req, res) => {
    const { name, email } = req.body;
    const userId = req.session.user.id;

    try {
        await db.query('UPDATE users SET name=?, email=? WHERE id=?', [name, email, userId]);
        
        // Update session state
        req.session.user.name = name;
        req.session.user.email = email; // Good practice to update email too

        res.redirect('/profile?status=updated');
    } catch (err) {
        console.error("DETAILED UPDATE ERROR:", err.message); 
        
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).send("This email is already taken by another user.");
        }
        res.status(500).send("Update Error: " + err.message);
    }
};

// POST: Delete Account
exports.deleteAccount = async (req, res) => {
    const userId = req.session.user.id;

    try {
        // Perform cleanup (Order items -> Orders -> User)
        await db.query(`
            DELETE FROM order_items 
            WHERE order_id IN (SELECT id FROM orders WHERE user_id = ?)
        `, [userId]);
        
        await db.query('DELETE FROM orders WHERE user_id = ?', [userId]);
        await db.query('DELETE FROM users WHERE id = ?', [userId]);

        req.session.destroy((err) => {
            if (err) throw err;
            res.redirect('/');
        });
    } catch (err) {
        console.error("Deletion Error:", err);
        res.status(500).send("Account Deletion Error");
    }
};