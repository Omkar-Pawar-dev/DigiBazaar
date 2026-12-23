const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const cartController = require('../controllers/cartController');
const { isLoggedIn } = require('../middleware/auth');

router.get('/', productController.getHomePage);
router.get('/product/:id', productController.getProductDetails);
router.get('/order-success', cartController.getOrderSuccess);
// Compatibility route: some pages may link to /checkout directly
router.get('/checkout', isLoggedIn, cartController.getCheckout);

module.exports = router;