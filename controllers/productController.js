const db = require('../config/db');

/**
 * GET /
 * Home Page with filtering, searching, and pagination
 */
exports.getHomePage = async (req, res) => {
    try {
        // 1. Capture ALL active filters
        const filters = {
            q: req.query.q || '',
            category: req.query.category || '',
            sort: req.query.sort || '',
            minPrice: req.query.minPrice || '',
            maxPrice: req.query.maxPrice || '',
            page: parseInt(req.query.page) || 1
        };

        const limit = 8;
        const offset = (filters.page - 1) * limit;

        const { where, params } = buildSearchQuery(
            filters.q,
            filters.category,
            filters.minPrice,
            filters.maxPrice
        );
        const orderBy = getSortSQL(filters.sort);

        const [
            [[{ total }]], 
            [products], 
            [categories],
            [[priceBounds]] // Fetching MIN and MAX
        ] = await Promise.all([
            db.query(`SELECT COUNT(*) as total FROM products p LEFT JOIN categories c ON p.category_id = c.id ${where}`, params),
            db.query(`SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id ${where} ${orderBy} LIMIT ? OFFSET ?`, [...params, limit, offset]),
            db.query('SELECT * FROM categories ORDER BY name ASC'),
            db.query('SELECT MIN(price) as minDB, MAX(price) as maxDB FROM products')
        ]);

        const minBound = Math.floor((priceBounds.minDB || 0) - 1);
        const maxBound = Math.ceil((priceBounds.maxDB || 100000) + 1);

        // AJAX check for live search
        if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
            return res.json({
                products,
                total,
                currentPage: filters.page,
                totalPages: Math.ceil(total / limit)
            });
        }

        res.render('pages/index', {
            title: 'DigiBazaar',
            products,
            categories,
            totalPages: Math.ceil(total / limit),
            currentPage: filters.page,
            filters, 
            minBound, 
            maxBound
        });
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
};
/**
 * GET /product/:id
 * Individual Product Details
 */
exports.getProductDetails = async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);

        if (rows.length === 0) {
            return res.status(404).send("Product not found");
        }

        res.render('pages/product', {
            title: rows[0].name,
            product: rows[0]
        });
    } catch (err) {
        handleError(res, "Product Details Error", err);
    }
};

// --- HELPERS ---

function buildSearchQuery(q, category, minPrice, maxPrice) {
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
    if (minPrice) {
        where += " AND p.price >= ?";
        params.push(parseFloat(minPrice));
    }
    if (maxPrice) {
        where += " AND p.price <= ?";
        params.push(parseFloat(maxPrice));
    }
    return { where, params };
}

function getSortSQL(sort) {
    const sorts = {
        'price_low': "ORDER BY p.price ASC",
        'price_high': "ORDER BY p.price DESC"
    };
    return sorts[sort] || "ORDER BY p.id DESC";
}

function handleError(res, context, err) {
    console.error(`${context}:`, err);
    res.status(500).send("Internal Server Error");
}
