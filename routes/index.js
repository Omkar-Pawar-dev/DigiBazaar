const express = require('express');
const router = express.Router();

router.use('/cart', require('./cartRoutes'));
router.use('/', require('./productRoutes'));
router.use('/', require('./authRoutes'));
router.use('/', require('./userRoutes'));
router.use('/', require('./adminRoutes'));

module.exports = router;
