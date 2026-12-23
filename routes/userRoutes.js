const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { isLoggedIn } = require('../middleware/auth');

// Protected Profile Routes
router.get('/profile', isLoggedIn, userController.getProfile);
router.post('/profile/update', isLoggedIn, userController.updateProfile);
router.post('/profile/delete', isLoggedIn, userController.deleteAccount);

module.exports = router;