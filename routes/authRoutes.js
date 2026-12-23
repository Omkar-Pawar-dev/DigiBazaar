const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { isGuest } = require('../middleware/auth');

// Only guests (not logged in) can see the login page
router.get('/login', isGuest, authController.getLogin);
router.post('/login', authController.postLogin);
router.get('/logout', authController.logout);
router.get('/signup', isGuest, authController.getSignup);
router.post('/signup', authController.postSignup);

module.exports = router;