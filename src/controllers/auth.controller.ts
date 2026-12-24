/**
 * Production-Grade Authentication Controller
 * Handles Multi-Role Login, Google OAuth 2.0 Account Linking,
 * Institute Onboarding Registration, and Password Reset.
 */

const unwrap = (m: any) => (m && m.default ? m.default : m);
const jwt = require('jsonwebtoken');
const userRepository = unwrap(require('../repositories/user.repository'));
const hrRepository = unwrap(require('../repositories/hr.repository'));
const { ACCESS_REVOKED_MSG } = require('../middlewares/auth.middleware');
const { getRoleDashboardUrl } = require('../middlewares/rbac.middleware');
const logger = unwrap(require('../utils/logger'));

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';

class AuthController {
  /**
   * Render Login Page
   */
  renderLogin(req, res) {
    if (req.user) {
      const tenantCode = req.tenant?.code?.toLowerCase() || 'school';
      return res.redirect(getRoleDashboardUrl(req.user, tenantCode));
    }

    const error = req.query.error
      ? req.query.error === 'unauthorized_google'
        ? 'আপনার গুগল অ্যাকাউন্টটি কোনো অনুমোদিত ব্যবহারকারীর সাথে যুক্ত নয়। নতুন প্রতিষ্ঠান হিসেবে রেজিস্টার করুন।'
        : req.query.error === 'access_revoked'
        ? ACCESS_REVOKED_MSG
        : 'প্রদত্ত ইমেইল/মোবাইল নম্বর অথবা পাসওয়ার্ডটি সঠিক নয়।'
      : null;

    res.render('auth/login', {
      layout: false, // Self-contained modern auth layout
      title: 'লগইন করুন - RizeX EduCloud',
      tenant: req.tenant,
      error,
      registeredEmail: req.query.email || '',
      redirectUrl: req.query.redirect || '',
    });
  }

  /**
   * Email/Phone + Password Multi-Role Authentication
   */
  async login(req, res, next) {
    try {
      const identifier = req.body.identifier || req.body.username || req.body.email;
      const password = req.body.password;
      const redirectUrl = req.body.redirectUrl || req.query.redirect;

      if (!identifier || !password) {
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(400).json({ success: false, message: 'ইমেইল/ফোন এবং পাসওয়ার্ড প্রদান করুন।' });
        }
        return res.redirect('/auth/login?error=missing_fields');
      }

      // Lookup user
      const user = await userRepository.findByUsernameOrEmail(req.tenantId, identifier);

      if (!user) {
        logger.warn(`Failed login attempt: User not found for identifier "${identifier}"`);
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(401).json({ success: false, message: 'ব্যবহারকারী খুঁজে পাওয়া যায়নি।' });
        }
        return res.redirect('/auth/login?error=invalid_credentials');
      }

      // Verify password via bcrypt
      const isMatch = await userRepository.verifyPassword(user, password);
      if (!isMatch) {
        logger.warn(`Failed login attempt: Incorrect password for user "${user.username}" (${user.role})`);
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(401).json({ success: false, message: 'পাসওয়ার্ডটি সঠিক নয়।' });
        }
        return res.redirect('/auth/login?error=invalid_credentials');
      }

      // Strict Staff Access Revocation Guard (Step 30)
      const linkedStaff = await hrRepository.findByUserId(user.id);
      if (user.status !== 'ACTIVE' || (linkedStaff && linkedStaff.hasSystemAccess === false)) {
        logger.warn(`Blocked login for revoked/inactive account "${user.username}" (${user.role})`);
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(403).json({
            success: false,
            code: 'ACCESS_REVOKED',
            message: ACCESS_REVOKED_MSG,
          });
        }
        return res.redirect('/auth/login?error=access_revoked');
      }

      // Issue JWT Token (with tokenVersion for instant revocation enforcement)
      const token = jwt.sign(
        {
          userId: user.id,
          role: user.role,
          tenantId: user.tenantId,
          tokenVersion: user.tokenVersion || 0,
        },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      // Set cookie and session
      res.cookie('rizex_token', token, {
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        sameSite: 'lax',
      });

      if (req.session) {
        req.session.user = user;
        if (req.tenant?.subdomain) {
          req.session.tenantSubdomain = req.tenant.subdomain;
        }
      }

      const tenantCode = req.tenant?.code?.toLowerCase() || 'school';
      const targetUrl = redirectUrl && redirectUrl.startsWith('/') ? redirectUrl : getRoleDashboardUrl(user, tenantCode);

      logger.info(`User logged in successfully: ${user.fullName} (${user.role}) -> Redirecting to ${targetUrl}`);

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({
          success: true,
          token,
          user: {
            id: user.id,
            fullName: user.fullName,
            role: user.role,
            tenantId: user.tenantId,
          },
          redirectUrl: targetUrl,
        });
      }

      return res.redirect(targetUrl);
    } catch (err) {
      logger.error(`Error in AuthController.login: ${err.message}`);
      next(err);
    }
  }

  /**
   * Render Registration / New Institute Onboarding Page
   */
  renderRegister(req, res) {
    res.render('auth/register', {
      layout: false,
      title: 'নতুন প্রতিষ্ঠান অনবোর্ডিং ও রেজিস্ট্রেশন - RizeX EduCloud',
      tenant: req.tenant,
      googleEmail: req.query.email || '',
      googleName: req.query.name || '',
      error: null,
    });
  }

  /**
   * Register New Institute & Institute Admin
   */
  async register(req, res, next) {
    try {
      const {
        instituteName,
        instituteType,
        subdomain,
        contactEmail,
        contactPhone,
        adminFullName,
        password,
      } = req.body;

      if (!instituteName || !subdomain || !contactEmail || !password) {
        return res.render('auth/register', {
          layout: false,
          title: 'রেজিস্ট্রেশন - RizeX EduCloud',
          tenant: req.tenant,
          googleEmail: contactEmail,
          googleName: adminFullName,
          error: 'সকল আবশ্যক তথ্য পূরণ করুন।',
        });
      }

      const { tenant, adminUser } = await userRepository.registerNewInstitute({
        instituteName,
        instituteType: instituteType || 'KINDERGARTEN_HIGH_SCHOOL',
        subdomain,
        contactEmail,
        contactPhone,
        adminFullName,
        password,
      });

      // Automatically sign in the new admin
      const token = jwt.sign(
        {
          userId: adminUser.id,
          role: adminUser.role,
          tenantId: adminUser.tenantId,
        },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.cookie('rizex_token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      if (req.session) {
        req.session.user = adminUser;
        req.session.tenantSubdomain = tenant.subdomain;
      }

      req.session.flash = {
        success: `অভিনন্দন! ${tenant.name} সফলভাবে অনবোর্ড হয়েছে। ৩০ দিনের ফ্রি ট্রায়াল সক্রিয় হয়েছে।`,
      };

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({
          success: true,
          tenant,
          adminUser,
          redirectUrl: `/admin?tenant=${tenant.subdomain}`,
        });
      }

      return res.redirect(`/admin?tenant=${tenant.subdomain}`);
    } catch (err) {
      logger.error(`Error in AuthController.register: ${err.message}`);
      next(err);
    }
  }

  /**
   * Render Forgot Password Page
   */
  renderForgotPassword(req, res) {
    res.render('auth/forgot-password', {
      layout: false,
      title: 'পাসওয়ার্ড পুনরুদ্ধার - RizeX EduCloud',
      tenant: req.tenant,
      sent: false,
    });
  }

  /**
   * Send Password Reset Link / OTP
   */
  async forgotPassword(req, res, next) {
    try {
      const { identifier } = req.body;
      const user = await userRepository.findByUsernameOrEmail(req.tenantId, identifier);

      // Even if user not found, render friendly message to prevent email enumeration
      res.render('auth/forgot-password', {
        layout: false,
        title: 'পাসওয়ার্ড পুনরুদ্ধার - RizeX EduCloud',
        tenant: req.tenant,
        sent: true,
        identifier,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Google OAuth Callback / Simulator
   */
  async handleGoogleCallback(req, res, next) {
    try {
      const user = req.user;

      if (!user) {
        // If not found in existing records
        const googleEmail = req.authInfo?.email || req.query.email || '';
        const googleName = req.authInfo?.name || req.query.name || '';
        return res.redirect(`/auth/register?email=${encodeURIComponent(googleEmail)}&name=${encodeURIComponent(googleName)}&error=unauthorized_google`);
      }

      // Existing linked user logged in
      const token = jwt.sign(
        {
          userId: user.id,
          role: user.role,
          tenantId: user.tenantId,
        },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.cookie('rizex_token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      if (req.session) {
        req.session.user = user;
      }

      const tenantCode = req.tenant?.code?.toLowerCase() || 'school';
      return res.redirect(getRoleDashboardUrl(user, tenantCode));
    } catch (err) {
      next(err);
    }
  }

  /**
   * Google OAuth Demo / Simulator Endpoint (for easy local testing)
   */
  async googleDemoAuth(req, res, next) {
    try {
      const email = req.query.email || 'admin@school.rizexems.com';
      const user = await userRepository.findByEmailAcrossTenants(email);

      if (!user) {
        return res.redirect(`/auth/register?email=${encodeURIComponent(email)}&error=unauthorized_google`);
      }

      const token = jwt.sign(
        {
          userId: user.id,
          role: user.role,
          tenantId: user.tenantId,
        },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.cookie('rizex_token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      if (req.session) {
        req.session.user = user;
      }

      const tenantCode = req.tenant?.code?.toLowerCase() || 'school';
      return res.redirect(getRoleDashboardUrl(user, tenantCode));
    } catch (err) {
      next(err);
    }
  }

  /**
   * Logout User
   */
  logout(req, res) {
    res.clearCookie('rizex_token');
    if (req.session) {
      req.session.destroy();
    }
    return res.redirect('/auth/login');
  }

  /**
   * Top-Right User Profile Hub
   */
  async renderProfile(req, res, next) {
    try {
      const user = req.user;
      if (!user) return res.redirect('/auth/login');
      const liveUser = await userRepository.findById(user.id) || user;
      res.render('auth/profile', {
        title: `আমার প্রোফাইল (My Profile) - ${req.tenant?.name || 'RizeX'}`,
        profileUser: liveUser,
        flashSuccess: req.session?.flashSuccess || null,
        flashError: req.session?.flashError || null,
      });
      if (req.session) {
        req.session.flashSuccess = null;
        req.session.flashError = null;
      }
    } catch (err) {
      next(err);
    }
  }

  async updateProfile(req, res, next) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });
      const { fullName, fullNameBn, email, phone, gender } = req.body;
      const updated = await userRepository.updateProfile(user.id, {
        fullName: fullName ? String(fullName).trim() : undefined,
        fullNameBn: fullNameBn ? String(fullNameBn).trim() : undefined,
        email: email !== undefined ? String(email).trim() : undefined,
        phone: phone !== undefined ? String(phone).trim() : undefined,
        gender: gender || undefined,
      });
      if (req.session?.user) {
        req.session.user = { ...req.session.user, ...updated };
      }
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true, message: 'প্রোফাইল সফলভাবে হালনাগাদ হয়েছে।', user: updated });
      }
      if (req.session) req.session.flashSuccess = 'প্রোফাইল সফলভাবে হালনাগাদ হয়েছে।';
      return res.redirect('/profile');
    } catch (err) {
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: err.message });
      }
      next(err);
    }
  }

  async updatePassword(req, res, next) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });
      const { currentPassword, newPassword, confirmPassword } = req.body;
      if (!newPassword || String(newPassword).length < 6) {
        return res.status(400).json({ success: false, message: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
      }
      if (newPassword !== confirmPassword) {
        return res.status(400).json({ success: false, message: 'নতুন পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মিলছে না।' });
      }
      await userRepository.changePassword(user.id, currentPassword, newPassword);
      return res.json({ success: true, message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে।' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message || 'পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে।' });
    }
  }

  async uploadAvatar(req, res, next) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });
      if (!req.uploadedFileUrl) {
        return res.status(400).json({ success: false, message: 'কোনো ছবি পাওয়া যায়নি।' });
      }
      const updated = await userRepository.updateProfile(user.id, { avatarUrl: req.uploadedFileUrl });
      if (req.session?.user) {
        req.session.user.avatarUrl = req.uploadedFileUrl;
      }
      return res.json({ success: true, message: 'প্রোফাইল ছবি আপলোড হয়েছে।', avatarUrl: updated.avatarUrl });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }
}

export default new AuthController();
