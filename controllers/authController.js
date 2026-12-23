const bcrypt = require('bcryptjs');
const db = require('../config/db');

// --- GET ROUTES (Views) ---

exports.getLogin = (req, res) => {
    res.render('pages/login', { title: 'Login', error: null });
};

exports.getSignup = (req, res) => {
    res.render('pages/signup', { title: 'Sign Up', error: null });
};

// --- POST ROUTES (Logic) ---

exports.postLogin = async (req, res) => {
    const { email, password } = req.body;

    try {
        const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        const user = users[0];

        // 1. Verify user exists and password matches
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.render('pages/login', { 
                title: 'Login', 
                error: 'Invalid email or password.' 
            });
        }

        // 2. Initialize Session
        req.session.user = {
            id: user.id,
            name: user.name,
            role: user.role
        };

        // 3. Role-Based Redirect
        const dashboardPath = (user.role === 'admin' || user.role === 'employee') 
            ? '/admin' 
            : '/profile';
            
        return res.redirect(`${dashboardPath}?msg=logged_in`);

    } catch (err) {
        console.error("Login Error:", err);
        res.status(500).render('pages/login', { title: 'Login', error: 'Internal Server Error' });
    }
};

exports.postSignup = async (req, res) => {
    const { name, email, password } = req.body;

    try {
        // 1. Check if user already exists
        const [existingUser] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existingUser.length > 0) {
            return res.render('pages/signup', { 
                title: 'Sign Up', 
                error: 'Email is already in use.' 
            });
        }

        // 2. Hash password and save
        const hashedPassword = await bcrypt.hash(password, 10);
        await db.query(
            'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
            [name, email, hashedPassword, 'customer'] // Default role to customer
        );

       res.redirect('/login?msg=signed_up');
    } catch (err) {
        console.error("Signup Error:", err);
        res.status(500).render('pages/signup', { title: 'Sign Up', error: 'Could not create account.' });
    }
};

// --- AUTH ACTIONS ---

exports.logout = (req, res) => {
    req.session.destroy((err) => {
        if (err) console.log("Logout Error:", err);
        // Let them know they are out safely
        res.redirect('/?msg=logged_out');
    });
};