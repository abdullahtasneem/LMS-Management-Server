/**
 * Passport.js Authentication Configuration
 * Supports Google OAuth 2.0 ("Continue with Google") and Local Session Serialization.
 */

const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const userRepository = require('../repositories/user.repository');
const logger = require('../utils/logger');

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || 'mock-google-client-id.apps.googleusercontent.com';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || 'mock-google-client-secret';

// Configure Google OAuth Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || '/auth/google/callback',
      passReqToCallback: true,
    },
    async (req, accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails && profile.emails[0]?.value;
        if (!email) {
          return done(null, false, { message: 'Google অ্যাকাউন্টে কোনো ইমেইল ঠিকানা পাওয়া যায়নি।' });
        }

        logger.info(`[Google OAuth] Received sign-in attempt for email: ${email}`);

        // Lookup account in existing user database across tenants
        const user = await userRepository.findByEmailAcrossTenants(email);

        if (user) {
          logger.info(`[Google OAuth] Linked user account found: ${user.fullName} (${user.role}) for tenant: ${user.tenantId || 'GLOBAL'}`);
          return done(null, user);
        }

        // User not registered: pass profile for registration/onboarding redirect
        logger.info(`[Google OAuth] New user authenticated via Google: ${email}. Redirecting to onboarding.`);
        return done(null, false, {
          isNewGoogleUser: true,
          email,
          name: profile.displayName || profile.name?.givenName,
          avatarUrl: profile.photos && profile.photos[0]?.value,
          googleId: profile.id,
          message: 'আপনার গুগল ইমেইলটি কোনো অ্যাকাউন্টের সাথে নিবন্ধিত নয়। অনুগ্রহ করে নতুন প্রতিষ্ঠান হিসেবে রেজিস্টার করুন।',
        });
      } catch (err) {
        logger.error(`[Google OAuth] Error during authentication: ${err.message}`);
        return done(err, null);
      }
    }
  )
);

// Serialize user into session
passport.serializeUser((user, done) => {
  done(null, { id: user.id, role: user.role, tenantId: user.tenantId });
});

// Deserialize user from session
passport.deserializeUser(async (sessionUser, done) => {
  try {
    const user = await userRepository.findById(sessionUser.id);
    done(null, user || sessionUser);
  } catch (err) {
    done(err, null);
  }
});

module.exports = passport;
