import 'dotenv/config';
import path from 'path';
import express, { Request, Response, NextFunction } from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import session from 'express-session';
import cors from 'cors';
import routes from './src/routes';
import logger from './src/utils/logger';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const tenantResolver = require('./src/middlewares/tenantResolver');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const i18nMiddleware = require('./src/middlewares/i18n.middleware');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { notFoundHandler, errorHandler } = require('./src/middlewares/errorHandler');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const cronService = require('./src/services/cron.service');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const passport = require('./src/config/passport');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { authMiddleware } = require('./src/middlewares/auth.middleware');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { typeContextMiddleware } = require('./src/middlewares/typeContext.middleware');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { attachTenantConfig } = require('./src/middlewares/attachTenantConfig');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { subscriptionGuard } = require('./src/middlewares/subscriptionGuard.middleware');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { attachPermissionHelpers } = require('./src/middlewares/permission.middleware');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { toBanglaNumber, formatCurrency, formatDate } = require('./src/utils/helpers');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const staffSyncService = require('./src/services/staffSync.service');

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : ['http://localhost:3000', 'http://127.0.0.1:3000'];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes('*') ||
        allowedOrigins.includes(origin) ||
        process.env.NODE_ENV !== 'production'
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Accept',
      'x-tenant-id',
      'x-tenant-subdomain',
    ],
  })
);

import { toNodeHandler } from 'better-auth/node';
import { auth } from './src/config/auth';

app.use(compression());
app.use(cookieParser());
app.all('/api/auth/*splat', toNodeHandler(auth));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'rizex-default-insecure-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());
app.use(express.static(path.join(__dirname, 'public')));

app.use(tenantResolver);
app.use(i18nMiddleware);
app.use(authMiddleware);
app.use(typeContextMiddleware);
app.use(attachTenantConfig);
app.use(subscriptionGuard);
app.use(attachPermissionHelpers);

app.use((req: Request & { session?: any }, res: Response, next: NextFunction) => {
  res.locals.currentPath = req.path || '/';
  res.locals.currentUrl = req.originalUrl || req.url || '/';
  res.locals.currentQuery = req.query || {};
  res.locals.toBanglaNumber = toBanglaNumber;
  res.locals.formatCurrency = formatCurrency;
  res.locals.formatDate = formatDate;

  if (req.session && req.session.flash) {
    res.locals.flash = req.session.flash;
    delete req.session.flash;
  }
  next();
});

staffSyncService.syncAllOrphanInternalUsers().catch((err: Error) => {
  logger.warn('Startup orphan staff sync warning:', err.message);
});

app.use('/', routes);
app.use(notFoundHandler);
app.use(errorHandler);

if (process.env.NODE_ENV !== 'test') {
  cronService.start();
  app.listen(PORT, () => {
    logger.info(`RizeX Multi-Tenant EMS (TypeScript) running on port ${PORT}`);
  });
}

export default app;
