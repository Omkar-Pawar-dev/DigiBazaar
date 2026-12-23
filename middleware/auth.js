
module.exports = {
    isLoggedIn: (req, res, next) => {
        if (req.session.user) return next();
        res.redirect('/login');
    },

    // Check if the user is an Admin
    isAdmin: (req, res, next) => {
        if (req.session.user && req.session.user.role === 'admin') {
            return next();
        }
        res.status(403).send("Access Denied: Admins Only");
    },

    // Check if user is at least an Employee (Admins also count as employees)
    isStaff: (req, res, next) => {
        const role = req.session.user?.role;
        if (role === 'admin' || role === 'employee') {
            return next();
        }
        res.status(403).send("Access Denied: Staff Only");
    },

    isGuest: (req, res, next) => {
        if (!req.session.user) return next();

        // If a user is already logged in and tries to hit /login:
        if (req.session.user.role === 'admin' || req.session.user.role === 'employee') {
            return res.redirect('/admin');
        }
        res.redirect('/profile');
    }

};