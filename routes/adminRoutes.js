const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { isLoggedIn, isStaff, isAdmin } = require('../middleware/auth');

// --- STAFF & ADMIN ACCESS (Shared) ---
// Dashboard and viewing resources
router.get('/admin', isLoggedIn, isStaff, adminController.getDashboard);
router.get('/admin/products', isLoggedIn, isStaff, adminController.getProducts);
router.get('/admin/orders', isLoggedIn, isStaff, adminController.getOrders);
router.get('/admin/orders/:id', isLoggedIn, isStaff, adminController.getOrderDetails);
router.post('/admin/orders/update-status', isLoggedIn, isStaff, adminController.updateOrderStatus);
// --- ADMIN ONLY ACCESS ---

// User Management
router.get('/admin/users', isLoggedIn, isAdmin, adminController.getUsers);
router.post('/admin/users/add', isLoggedIn, isAdmin, adminController.addUser);
router.post('/admin/users/update-role', isLoggedIn, isAdmin, adminController.updateUserRole);
router.post('/admin/users/delete/:id', isLoggedIn, isAdmin, adminController.deleteUser);

// Product Management (Write/Delete)
router.post('/admin/products/add', isLoggedIn, isAdmin, adminController.addProduct);
router.post('/admin/products/delete/:id', isLoggedIn, isAdmin, adminController.deleteProduct);
router.post('/admin/products/edit/:id', isLoggedIn, isAdmin, adminController.updateProduct);

// Category Management
router.get('/admin/categories', isLoggedIn, isAdmin, adminController.getCategories);
router.post('/admin/categories/add', isLoggedIn, isAdmin, adminController.addCategory);
router.post('/admin/categories/delete/:id', isLoggedIn, isAdmin, adminController.deleteCategory);

module.exports = router;