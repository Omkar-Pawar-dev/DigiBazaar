const db = require('../config/db');
const bcrypt = require('bcryptjs');
const PAGE_SIZE = 10;

function normalizePage(value) {
    const parsed = parseInt(value, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

// ==========================================
// 1. DASHBOARD
// ==========================================

exports.getDashboard = async (req, res) => {
    try {
        const [[users], [ordersCount], [sales], [recentOrders]] = await Promise.all([
            db.query('SELECT COUNT(*) as count FROM users'),
            db.query('SELECT COUNT(*) as count FROM orders'),
            db.query('SELECT SUM(total_price) as total FROM orders'),
            db.query(`
                SELECT o.*, u.name as customer_name 
                FROM orders o JOIN users u ON o.user_id = u.id 
                ORDER BY o.created_at DESC LIMIT 5
            `)
        ]);

        res.render('pages/admin/dashboard', {
            title: 'Admin Panel',
            stats: {
                users: users[0].count,
                orders: ordersCount[0].count,
                sales: sales[0].total || 0
            },
            orders: recentOrders
        });
    } catch (err) {
        console.error("Dashboard Error:", err);
        res.status(500).send("Dashboard Data Missing");
    }
};

// ==========================================
// 2. USER MANAGEMENT
// ==========================================

exports.getUsers = async (req, res) => {
    try {
        const page = normalizePage(req.query.page);
        const limit = PAGE_SIZE;
        const offset = (page - 1) * limit;
        const q = (req.query.q || '').trim();
        const searchParams = [`%${q}%`, `%${q}%`];

        const [[[{ total }]], [users]] = await Promise.all([
            db.query('SELECT COUNT(*) as total FROM users WHERE name LIKE ? OR email LIKE ?', searchParams),
            db.query(
            'SELECT id, name, email, role, created_at FROM users WHERE name LIKE ? OR email LIKE ? ORDER BY id DESC LIMIT ? OFFSET ?',
            [...searchParams, limit, offset]
            )
        ]);
        const totalPages = Math.max(1, Math.ceil(total / limit));

        res.render('pages/admin/users', {
            title: 'User Management',
            users,
            totalPages,
            currentPage: page,
            basePath: '/admin/users',
            filters: { q }
        });
    } catch (err) { 
        console.error("Get Users Error:", err);
        res.status(500).send("Error loading users"); 
    }
};

exports.addUser = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);

        await db.query(
            'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
            [name, email, hashedPassword, role || 'customer']
        );

        res.redirect('/admin/users?success=User+Added');
    } catch (err) {
        console.error("Add User Error:", err);
        res.redirect('/admin/users?error=Email+already+exists');
    }
};

// POST: Update user role
exports.updateUserRole = async (req, res) => {
    try {
        const { userId, role } = req.body;
        await db.query('UPDATE users SET role = ? WHERE id = ?', [role, userId]);
        res.redirect('/admin/users?success=Role+Updated');
    } catch (err) {
        res.redirect('/admin/users?error=Update+Failed');
    }
};

// POST: Delete user
exports.deleteUser = async (req, res) => {
    try {
        const userId = req.params.id;
        // Prevent admin from deleting themselves (safety check)
        if (userId == req.session.user.id) {
            return res.redirect('/admin/users?error=Cannot+delete+yourself');
        }
        await db.query('DELETE FROM users WHERE id = ?', [userId]);
        res.redirect('/admin/users?success=User+Deleted');
    } catch (err) {
        res.redirect('/admin/users?error=Delete+Failed');
    }
};

// ==========================================
// 3. PRODUCT MANAGEMENT
// ==========================================

exports.getProducts = async (req, res) => {
    try {
        const page = normalizePage(req.query.page);
        const limit = PAGE_SIZE;
        const offset = (page - 1) * limit;
        const q = (req.query.q || '').trim();
        const category = req.query.category || '';

        let where = "WHERE 1=1";
        let params = [];

        if (q) {
            where += " AND (p.name LIKE ? OR p.description LIKE ?)";
            params.push(`%${q}%`, `%${q}%`);
        }
        if (category) {
            where += " AND c.name = ?";
            params.push(category);
        }

        const [[[{ total }]], [products], [categories]] = await Promise.all([
            db.query(
                `SELECT COUNT(*) as total FROM products p 
                 LEFT JOIN categories c ON p.category_id = c.id ${where}`, params
            ),
            db.query(
                `SELECT p.*, c.name AS category_name FROM products p 
                 LEFT JOIN categories c ON p.category_id = c.id 
                 ${where} ORDER BY p.id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]
            ),
            db.query('SELECT * FROM categories ORDER BY name ASC')
        ]);
        const totalPages = Math.max(1, Math.ceil(total / limit));

        res.render('pages/admin/products', {
            title: 'Inventory Management',
            products,
            categories,
            totalPages,
            currentPage: page,
            basePath: '/admin/products',
            filters: { q, category }
        });
    } catch (err) {
        console.error("Get Products Error:", err);
        res.status(500).send("Error loading products");
    }
};

exports.addProduct = async (req, res) => {
    try {
        const { name, category_id, price, stock, description, image_url } = req.body;
        await db.query(
            'INSERT INTO products (name, category_id, price, stock_quantity, description, image_url) VALUES (?, ?, ?, ?, ?, ?)',
            [name, category_id, price, stock, description, image_url]
        );
        res.redirect('/admin/products?status=added');
    } catch (err) {
        console.error("Add Product Error:", err);
        res.status(500).send("Error adding product");
    }
};

exports.deleteProduct = async (req, res) => {
    try {
        await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
        res.redirect('/admin/products?status=deleted');
    } catch (err) {
        console.error("Delete Product Error:", err);
        res.status(500).send("Error deleting product");
    }
};

exports.updateProduct = async (req, res) => {
    const productId = req.params.id;
    const { 
        name, 
        category_id, 
        price, 
        stock_quantity, 
        image_url, 
        description 
    } = req.body;

    try {
        const query = `
            UPDATE products 
            SET name = ?, 
                category_id = ?, 
                price = ?, 
                stock_quantity = ?, 
                image_url = ?, 
                description = ? 
            WHERE id = ?
        `;

        const values = [
            name, 
            category_id, 
            price, 
            stock_quantity, 
            image_url, 
            description, 
            productId
        ];

        await db.query(query, values);

        // Redirect back to the inventory page with a success toast
        res.redirect('/admin/products?msg=product_updated');
        
    } catch (err) {
        console.error("Update Product Error:", err);
        res.status(500).send("Failed to update product. Check server logs.");
    }
};
// ==========================================
// 4. CATEGORY MANAGEMENT
// ==========================================

exports.getCategories = async (req, res) => {
    try {
        const page = normalizePage(req.query.page);
        const limit = PAGE_SIZE;
        const offset = (page - 1) * limit;
        const q = (req.query.q || '').trim();
        const search = [`%${q}%`];

        const [[[{ total }]], [categories]] = await Promise.all([
            db.query('SELECT COUNT(*) as total FROM categories WHERE name LIKE ?', search),
            db.query(
                'SELECT * FROM categories WHERE name LIKE ? ORDER BY name ASC LIMIT ? OFFSET ?',
                [...search, limit, offset]
            )
        ]);
        const totalPages = Math.max(1, Math.ceil(total / limit));

        res.render('pages/admin/categories', { 
            title: 'Category Management',
            categories, 
            totalPages, 
            currentPage: page, 
            basePath: '/admin/categories', 
            filters: { q } 
        });
    } catch (err) {
        console.error("Get Categories Error:", err);
        res.status(500).send("Error loading categories");
    }
};

exports.addCategory = async (req, res) => {
    try {
        await db.query('INSERT INTO categories (name) VALUES (?)', [req.body.name]);
        res.redirect('/admin/categories?status=added');
    } catch (err) {
        console.error("Add Category Error:", err);
        res.status(500).send("Error adding category");
    }
};

exports.deleteCategory = async (req, res) => {
    try {
        await db.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
        res.redirect('/admin/categories?status=deleted');
    } catch (err) {
        console.error("Delete Category Error:", err);
        res.status(400).send("Cannot delete category: Products are currently using it.");
    }
};

// ==========================================
// 5. ORDER MANAGEMENT
// ==========================================

exports.getOrders = async (req, res) => {
    try {
        const page = normalizePage(req.query.page);
        const limit = PAGE_SIZE;
        const offset = (page - 1) * limit;
        const status = (req.query.status || '').trim();
        const allowed = new Set(['pending', 'paid', 'shipped', 'delivered', 'cancelled', 'returned']);
        const safeStatus = allowed.has(status) ? status : '';

        let where = "WHERE 1=1";
        let params = [];
        
        if (safeStatus) {
            where += ` AND o.status = ?`;
            params.push(safeStatus);
        }

        const [[[{ total }]], [orders]] = await Promise.all([
            db.query(`SELECT COUNT(*) as total FROM orders o ${where}`, params),
            db.query(
                `SELECT o.*, u.name as customer_name FROM orders o 
                 JOIN users u ON o.user_id = u.id ${where} 
                 ORDER BY o.id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]
            )
        ]);
        const totalPages = Math.max(1, Math.ceil(total / limit));

        res.render('pages/admin/orders', {
            title: 'Order Management',
            orders,
            totalPages,
            currentPage: page,
            basePath: '/admin/orders',
            filters: { status: safeStatus }
        });
    } catch (err) { 
        console.error("Get Orders Error:", err);
        res.status(500).send("Error loading orders"); 
    }
};

exports.getOrderDetails = async (req, res) => {
    try {
        const orderId = req.params.id;

        // 1. Get the main order info + customer name
        const [[order]] = await db.query(`
            SELECT o.*, u.name as customer_name, u.email as customer_email 
            FROM orders o 
            JOIN users u ON o.user_id = u.id 
            WHERE o.id = ?`, [orderId]);

        if (!order) return res.status(404).send("Order not found");

        // 2. Get all items belonging to this specific order
        const [items] = await db.query(`
            SELECT oi.*, p.name, p.image_url 
            FROM order_items oi 
            JOIN products p ON oi.product_id = p.id 
            WHERE oi.order_id = ?`, [orderId]);

        res.render('pages/admin/order_details', { 
            title: `Order #${orderId}`, 
            order, 
            items 
        });
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
};

exports.updateOrderStatus = async (req, res) => {
    const { orderId, status } = req.body;

    try {
        const allowedStatuses = new Set([
            'pending',
            'paid',
            'shipped',
            'delivered',
            'cancelled',
            'returned'
        ]);
        if (!allowedStatuses.has(status)) {
            return res.redirect('/admin?error=InvalidStatus');
        }

        await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, orderId]);
        
        // Redirect back with a success toast!
        res.redirect('/admin?msg=status_updated');
    } catch (err) {
        console.error("Status Update Error:", err);
        res.status(500).send("Internal Server Error");
    }
};