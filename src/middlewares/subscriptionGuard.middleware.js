/**
 * Subscription Expiry Guard Middleware (Step 20)
 *
 * Automatically guards all tenant routes against expired SaaS rentals or suspended accounts.
 * If a tenant's subscription has lapsed beyond the grace period:
 * - Real browsers see a clean, branded "Subscription Expired — Contact RizeX Support" notice screen.
 * - API / AJAX requests receive HTTP 402 Payment Required with machine-readable error payload.
 */

const logger = require('../utils/logger');

function subscriptionGuard(req, res, next) {
  // 1. Bypass Super Admin portal, webhooks, authentication logout, public verification, and static assets
  if (req.isSuperAdmin) return next();
  if (req.session && req.session.impersonatedFrom) return next(); // Super admin impersonation
  if (req.path.startsWith('/super-admin') || req.originalUrl?.startsWith('/super-admin')) return next();
  if (req.path.startsWith('/auth/logout') || req.path === '/logout') return next();
  if (req.path.startsWith('/verify') || req.path.startsWith('/payment') || req.path.startsWith('/api/v1/webhooks')) return next();
  
  // Static asset bypass
  if (
    req.path.startsWith('/public') ||
    req.path.endsWith('.css') ||
    req.path.endsWith('.js') ||
    req.path.endsWith('.png') ||
    req.path.endsWith('.jpg') ||
    req.path.endsWith('.svg') ||
    req.path.endsWith('.ico') ||
    req.path.endsWith('.woff') ||
    req.path.endsWith('.woff2')
  ) {
    return next();
  }

  // If no tenant resolved (e.g. root without tenant query), proceed
  if (!req.tenant) return next();

  const tenant = req.tenant;
  const now = Date.now();

  // 2. Check explicitly suspended status
  if (tenant.isSuspended || tenant.subscriptionStatus === 'SUSPENDED') {
    logger.warn(`[SubscriptionGuard] Access blocked on suspended tenant: ${tenant.name} (${tenant.subdomain})`);
    
    const isApi = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html')) || req.path.startsWith('/api/');
    if (isApi) {
      return res.status(403).json({
        success: false,
        code: 'TENANT_SUSPENDED',
        message: 'Institution portal is suspended. Please contact RizeX Support.',
        reason: tenant.suspensionReason || 'Account suspended by platform administration.',
      });
    }

    return res.status(403).render('errors/suspended', {
      layout: false,
      title: 'Portal Access Suspended',
      tenant,
      reason: tenant.suspensionReason || 'প্রতিষ্ঠানটির অ্যাকাউন্ট সাময়িকভাবে স্থগিত করা হয়েছে। RizeX সাপোর্টে যোগাযোগ করুন।',
    });
  }

  // 3. Check subscription expiry
  const expiryRaw = tenant.subscriptionExpiryDate || tenant.subscriptionEndsAt || tenant.trialEndsAt;
  const graceDays = Number(tenant.gracePeriodDays !== undefined ? tenant.gracePeriodDays : 7);
  let isExpired = tenant.subscriptionStatus === 'EXPIRED';

  if (!isExpired && expiryRaw) {
    const expiryTimestamp = new Date(expiryRaw).getTime();
    const gracePeriodEnd = expiryTimestamp + (graceDays * 24 * 60 * 60 * 1000);
    if (now > gracePeriodEnd) {
      isExpired = true;
    }
  }

  if (isExpired) {
    logger.warn(`[SubscriptionGuard] Access blocked on expired tenant: ${tenant.name} (${tenant.subdomain})`);

    const isApi = req.xhr || (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html')) || req.path.startsWith('/api/');
    if (isApi) {
      return res.status(402).json({
        success: false,
        code: 'SUBSCRIPTION_EXPIRED',
        message: 'Institution SaaS subscription has expired. Please renew your plan to resume access.',
        tenant: {
          id: tenant.id,
          name: tenant.name,
          subdomain: tenant.subdomain,
          expiryDate: expiryRaw,
          plan: tenant.plan?.name,
        },
      });
    }

    return res.status(402).render('errors/expired', {
      layout: false,
      title: 'সাবস্ক্রিপশনের মেয়াদ উত্তীর্ণ হয়েছে | RizeX Support',
      tenant,
      expiryDate: expiryRaw,
      graceDays,
      plan: tenant.plan?.name || 'Standard Pro',
      rentAmount: tenant.rentAmount || tenant.monthlyFee || 5000,
      billingCycle: tenant.billingCycle || 'MONTHLY',
      supportPhone: '+880 1700-000000',
      supportEmail: 'billing@rizexcloud.com',
      whatsappSupport: '8801700000000',
    });
  }

  next();
}

module.exports = { subscriptionGuard };
