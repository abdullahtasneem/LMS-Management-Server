/**
 * Authentication Routes
 * Multi-Role Login, Registration, Google OAuth, and Password Reset
 */

const express = require('express');
const router = express.Router();
const _authController_mod = require('../controllers/auth.controller');

const authController = _authController_mod?.default || _authController_mod;
const _passport_mod = require('../config/passport');

const passport = _passport_mod?.default || _passport_mod;

// 1. Login
router.get('/login', (req, res) => authController.renderLogin(req, res));
router.post('/login', (req, res, next) => authController.login(req, res, next));

// 2. Institute Onboarding Registration
router.get('/register', (req, res) => authController.renderRegister(req, res));
router.post('/register', (req, res, next) => authController.register(req, res, next));

// 3. Password Recovery
router.get('/forgot-password', (req, res) => authController.renderForgotPassword(req, res));
router.post('/forgot-password', (req, res, next) => authController.forgotPassword(req, res, next));

// 4. Google OAuth 2.0
router.get('/google', (req, res, next) => {
  // If client ID is mock/unconfigured, gracefully fall back to demo selector
  if (!process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID.startsWith('mock')) {
    return authController.googleDemoAuth(req, res, next);
  }
  passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
});

router.get(
  '/google/callback',
  (req, res, next) => {
    if (!process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID.startsWith('mock')) {
      return authController.handleGoogleCallback(req, res, next);
    }
    passport.authenticate('google', { failureRedirect: '/auth/login?error=unauthorized_google' })(req, res, next);
  },
  (req, res, next) => authController.handleGoogleCallback(req, res, next)
);

// Dedicated Google OAuth test simulator endpoint
router.get('/google/demo', (req, res, next) => authController.googleDemoAuth(req, res, next));

// 5. Logout
router.get('/logout', (req, res) => authController.logout(req, res));
router.post('/logout', (req, res) => authController.logout(req, res));

export default router;
