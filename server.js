/**
 * RizeX EduCloud - Next-Gen Multi-Tenant Education Management Platform
 * Server Entrypoint
 */

require('dotenv').config();
const path = require('path');
const express = require('express');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const cors = require('cors');

const tenantResolver = require('./src/middlewares/tenantResolver');
const i18nMiddleware = require('./src/middlewares/i18n.middleware');
const { notFoundHandler, errorHandler } = require('./src/middlewares/errorHandler');
const routes = require('./src/routes');
const cronService = require('./src/services/cron.service');
const { renderAvatar, hasCustomPhoto } = require('./src/utils/avatarHelper');
const logger = require('./src/utils/logger');

const app = express();
const PORT = process.env.PORT || 5000;

// 1. Core Parsers & Security
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : ['http://localhost:3000', 'http://127.0.0.1:3000'];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes('*') ||
        allowedOrigins.includes(origin) ||
        process.env.NODE_ENV !== 'production'
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'x-tenant-id', 'x-tenant-subdomain'],
  })
);
app.use(compression());
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 2. Session Management
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'rizex-default-insecure-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax',
    },
  })
);

// 2.1 Passport Authentication
const passport = require('./src/config/passport');
app.use(passport.initialize());
app.use(passport.session());

// 3. Static Files
app.use(express.static(path.join(__dirname, 'public')));

// 4. View Engine (EJS)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'src/views'));

// 5. Zero-dependency Layout Support for EJS
app.use((req, res, next) => {
  const originalRender = res.render.bind(res);
  res.render = function (view, options = {}, callback) {
    if (typeof options === 'function') {
      callback = options;
      options = {};
    }

    const defaultLocals = {
      tenant: req.tenant || null,
      primaryColor: (req.tenant && req.tenant.primaryColor) || '#4f46e5',
      locale: req.locale || 'bn',
      currentUser: (req.session && req.session.user) || null,
      title: 'RizeX EduCloud',
      flash: (req.session && req.session.flash) || null,
      renderAvatar,
      hasCustomPhoto,
    };

    const mergedOptions = { ...defaultLocals, ...res.locals, ...options };
    const layout = options.layout !== undefined ? options.layout : 'layouts/main';

    const { translateHtmlForEnglish } = require('./src/utils/uiTranslator');
    const activeLocale = mergedOptions.locale || req.locale || 'bn';

    const sendRendered = (err, html) => {
      if (err) {
        if (callback) return callback(err);
        return next(err);
      }
      const finalHtml = activeLocale === 'en' ? translateHtmlForEnglish(html) : html;
      if (callback) return callback(null, finalHtml);
      return res.send(finalHtml);
    };

    if (layout) {
      originalRender(view, mergedOptions, (err, html) => {
        if (err) {
          if (callback) return callback(err);
          return next(err);
        }
        const layoutOptions = { ...mergedOptions, body: html };
        originalRender(layout, layoutOptions, sendRendered);
      });
    } else {
      originalRender(view, mergedOptions, sendRendered);
    }
  };
  next();
});

// 6. Multi-Tenant Resolution & Bilingual I18n Middlewares
app.use(tenantResolver);
app.use(i18nMiddleware);

// 6.1 Authentication & Session User Population
const { authMiddleware } = require('./src/middlewares/auth.middleware');
app.use(authMiddleware);

// 6.2 Type-Aware Context & Terminology (Step 20)
const { typeContextMiddleware } = require('./src/middlewares/typeContext.middleware');
app.use(typeContextMiddleware);

// 6.2B Centralized Tenant Configuration Engine (Step 40)
const { attachTenantConfig } = require('./src/middlewares/attachTenantConfig');
app.use(attachTenantConfig);

// 6.3 SaaS Subscription Expiry Guard (Step 20)
const { subscriptionGuard } = require('./src/middlewares/subscriptionGuard.middleware');
app.use(subscriptionGuard);

// 6.4 Granular Role Permission & Feature Gate View Helpers
const { attachPermissionHelpers } = require('./src/middlewares/permission.middleware');
app.use(attachPermissionHelpers);

// 7. Flash messaging and global helpers in view locals
const { toBanglaNumber, formatCurrency, formatDate } = require('./src/utils/helpers');
app.use((req, res, next) => {
  res.locals.currentPath = req.path || '/';
  res.locals.currentUrl = req.originalUrl || req.url || '/';
  res.locals.currentQuery = req.query || {};
  res.locals.toBanglaNumber = toBanglaNumber;
  if (!res.locals.formatCurrency) res.locals.formatCurrency = (amount) => formatCurrency(amount, req.locale || 'bn');
  if (!res.locals.formatDate) res.locals.formatDate = (date) => formatDate(date, req.locale || 'bn');

  if (req.session && req.session.flash) {
    const fl = { ...req.session.flash };
    if (req.locale === 'en' && fl.message) {
      const { translateTextSegment } = require('./src/utils/uiTranslator');
      fl.message = translateTextSegment(fl.message);
    }
    res.locals.flash = fl;
    delete req.session.flash;
  }
  next();
});

// 8. Application Routes
const staffSyncService = require('./src/services/staffSync.service');
// Execute startup Staff-First orphan user synchronization automatically
staffSyncService.syncAllOrphanInternalUsers().catch((err) => {
  logger.warn('Startup orphan staff sync warning:', err.message);
});

app.use('/', routes);

// 9. Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

// 10. Start Server
if (process.env.NODE_ENV !== 'test') {
  cronService.start();
  app.listen(PORT, () => {
    logger.info(`=======================================================`);
    logger.info(`  RizeX Multi-Tenant EMS is running on port ${PORT}`);
    logger.info(`  Root Admin: http://localhost:${PORT}/?tenant=admin`);
    logger.info(`  School:     http://localhost:${PORT}/?tenant=school`);
    logger.info(`  College:    http://localhost:${PORT}/?tenant=college`);
    logger.info(`  Alia Mad.:  http://localhost:${PORT}/?tenant=aliamadrasa`);
    logger.info(`  Qawmi Mad.: http://localhost:${PORT}/?tenant=qawmi`);
    logger.info(`=======================================================`);
  });
}

module.exports = app;
