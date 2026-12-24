import express from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { register, login, logout, deleteAccount, deleteAccountLimiter } from '../controllers/accountController.js';

const router = express.Router();

// registering a new user
// INPUT: email, username, password
// OUTPUT: success: true, userId OR succes: false, error
router.post('/register', register);

// logging in an existing user
// INPUT: identifier (email OR username), password
// OUTPUT: success: true OR succes: false, error
router.post('/login', login);

// logging out
// INPUT: nah not really
// OUTPUT: success: true
router.post('/logout', logout);

// deleting your own account (including profile, pins, comments, likes and follows)
// INPUT (body): password
// OUTPUT: 204 No Content OR success: false, error
router.delete("/me", requireAuth, deleteAccountLimiter, deleteAccount);

export default router;