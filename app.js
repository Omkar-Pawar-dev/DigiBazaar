const express = require('express');
const session = require('express-session');
const path = require('path');
require('dotenv').config();

const app = express();

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');

app.use(session({
    secret: process.env.SESSION_SECRET || 'digibazaar_secret',
    resave: false,
    saveUninitialized: true
}));

// Global user variable for EJS
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    res.locals.session = req.session;
    next();
});

app.set('views', path.join(__dirname, 'views'));
app.use(require('./routes'));

// Friendly not-found page fallback
app.use((req, res) => {
    res.status(404).render('pages/index', {
        title: 'DigiBazaar',
        products: [],
        categories: [],
        totalPages: 0,
        currentPage: 1,
        filters: { q: '', category: '', sort: '', minPrice: '', maxPrice: '', page: 1 },
        minBound: 0,
        maxBound: 100000
    });
});

// Centralized server error fallback
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).send('Something went wrong. Please try again.');
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 DigiBazaar Architected at http://localhost:${PORT}`));