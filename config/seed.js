const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const { faker } = require('@faker-js/faker');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'digibazaar'
};

// Define mapping for highly relevant images
const categoryConfigs = {
    'Electronics': { keywords: 'smartphone,laptop,headphones', prefix: 'Tech' },
    'Books': { keywords: 'book,novel,library', prefix: 'The' },
    'Clothing': { keywords: 'fashion,apparel,shirt', prefix: 'Urban' },
    'Home & Kitchen': { keywords: 'interior,kitchen,decor', prefix: 'Cozy' },
    'Sports': { keywords: 'fitness,gym,running', prefix: 'Pro' },
    'Beauty': { keywords: 'cosmetics,skincare', prefix: 'Glow' },
    'Toys': { keywords: 'lego,plush,toy', prefix: 'Kiddo' },
    'Automotive': { keywords: 'car,engine,parts', prefix: 'Turbo' },
    'Groceries': { keywords: 'fruit,vegetables,snack', prefix: 'Fresh' },
    'Furniture': { keywords: 'sofa,chair,table', prefix: 'Modern' },
    'Garden': { keywords: 'plants,tools,seeds', prefix: 'Green' },
    'Jewelry': { keywords: 'ring,necklace,watch', prefix: 'Luxury' }
};

async function seedDatabase() {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        console.log("🚀 Connection established. Fetching high-quality Unsplash data...");

        await connection.query('SET FOREIGN_KEY_CHECKS = 0');
        for (const table of ['order_items', 'orders', 'products', 'categories', 'users']) {
            await connection.query(`TRUNCATE TABLE ${table}`);
        }
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');

        const categories = Object.keys(categoryConfigs);
        for (const cat of categories) {
            await connection.query('INSERT INTO categories (name) VALUES (?)', [cat]);
        }

        const passwordHash = await bcrypt.hash('password123', 10);
        let userRecords = [['Admin User', 'admin@digibazaar.com', passwordHash, 'admin']];
        for (let i = 0; i < 20; i++) {
            userRecords.push([faker.person.fullName(), faker.internet.email().toLowerCase(), passwordHash, 'customer']);
        }
        await connection.query('INSERT INTO users (name, email, password, role) VALUES ?', [userRecords]);

        const productData = [];
        console.log("📦 Generating 10,000 products...");

        for (let i = 1; i <= 10000; i++) {
            const categoryName = categories[Math.floor(Math.random() * categories.length)];
            const config = categoryConfigs[categoryName];

            const productName = `${config.prefix} ${faker.commerce.productAdjective()} ${faker.commerce.product()}`;
            const description = faker.commerce.productDescription();
            const price = faker.commerce.price({ min: 15, max: 1500 });
            const stock = faker.number.int({ min: 5, max: 50 });

            // Using LoremFlickr because Unsplash Source is dead
            const keyword = config.keywords.split(',')[0];
            const imageUrl = `https://loremflickr.com/640/480/${encodeURIComponent(keyword)}?lock=${i}`;

            productData.push([
                productName,
                description,
                price,
                stock,
                categories.indexOf(categoryName) + 1,
                imageUrl
            ]);
        }

        // --- NEW CHUNKED INSERTION LOGIC ---
        const CHUNK_SIZE = 1000;
        console.log(`📤 Inserting products in batches of ${CHUNK_SIZE}...`);

        for (let i = 0; i < productData.length; i += CHUNK_SIZE) {
            const chunk = productData.slice(i, i + CHUNK_SIZE);
            await connection.query(
                'INSERT INTO products (name, description, price, stock_quantity, category_id, image_url) VALUES ?',
                [chunk]
            );
            console.log(`✅ Progress: ${i + chunk.length} / ${productData.length} products inserted.`);
        }
        console.log("✅ High-quality seeding complete!");
    } catch (error) {
        console.error("❌ Error:", error);
    } finally {
        if (connection) await connection.end();
        process.exit();
    }
}

seedDatabase();