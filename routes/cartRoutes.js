const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const { isLoggedIn } = require('../middleware/auth');

router.get('/', cartController.getCart);
router.post('/update', cartController.updateCart);
router.get('/checkout', isLoggedIn, cartController.getCheckout);
router.post('/success', isLoggedIn, cartController.postSuccess);


module.exports = router;