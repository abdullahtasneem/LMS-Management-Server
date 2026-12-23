/**
 * Dashboard Controller
 * Routes traffic to specialized institution dashboards or central super admin console.
 * Integrates 100% live database aggregations via dashboardService.
 */

const academicService = require('../services/academic.service');
const tenantService = require('../services/tenant.service');
const dashboardService = require('../services/dashboard.service');
const { INSTITUTE_TYPES, INSTITUTE_METADATA } = require('../config/constants');
const { toBanglaNumber, formatCurrency, formatDate } = require('../utils/helpers');
const logger = require('../utils/logger');

class DashboardController {
  async index(req, res, next) {
    try {
      // 1. If Super Admin Root Portal
      if (req.isSuperAdmin) {
        const [stats, tenants, revenue] = await Promise.all([
          tenantService.getPlatformStats(),
          tenantService.getAllTenants(),
          tenantService.getPlatformRevenueStats(),
        ]);
        return res.render('superadmin/index', {
          layout: 'layouts/superadmin',
          title: 'RizeX Super Admin Console',
          stats,
          tenants,
          revenue,
          instituteMetadata: INSTITUTE_METADATA,
        });
      }

      // 2. Role Portal Redirects (GUARDIAN / STUDENT / TEACHER never see Admin dashboard)
      if (req.user) {
        if (req.user.role === 'PARENT' || req.user.role === 'GUARDIAN') {
          return res.redirect('/guardian');
        }
        if (req.user.role === 'STUDENT') {
          return res.redirect('/student');
        }
        if (req.user.role === 'TEACHER') {
          return res.redirect('/teacher');
        }
      }

      // 3. Tenant Portal
      const tenant = req.tenant;
      const instituteType = req.instituteType;

      // Parallel query: static academic meta + live DB analytics
      const [academicData, analytics] = await Promise.all([
        academicService.getDashboardData(tenant.id, instituteType),
        dashboardService.getDashboardMetrics(tenant, req.user),
      ]);

      // Enrich tenant with live active student count for header and quota banner
      tenant.activeStudentCount = analytics?.studentStats?.total || 0;

      const viewData = {
        layout: 'layouts/main',
        title: `${tenant.name} - ${res.locals.__('nav.dashboard')}`,
        academic: academicData,
        analytics,
        stats: {
          ...academicData.stats,
          totalStudents: analytics.studentStats.total,
          totalStudentsBn: analytics.studentStats.totalBn,
          totalTeachers: analytics.staffStats.total,
          totalTeachersBn: analytics.staffStats.totalBn,
          attendanceRate: analytics.attendanceToday.percentageBn,
          attendanceRateRaw: analytics.attendanceToday.percentage,
          feesCollectedThisMonth: analytics.financialSnapshot.monthCollection,
          feesCollectedThisMonthFormatted: analytics.financialSnapshot.monthCollectionFormatted,
          activeSections: (academicData.classes || []).reduce((sum, c) => sum + (c.sectionsCount || 1), 0),
        },
        chartData: analytics.chartData,
        classes: academicData.classes || [],
        branches: academicData.branches || [],
        recentHifzLogs: academicData.recentHifzLogs || [],
        departments: academicData.departments || [],
        toBanglaNumber,
        formatCurrency,
        formatDate,
      };

      // Render universal dashboard wrapper which includes type-specific dashboard and quota banner
      return res.render('dashboard/index', viewData);
    } catch (error) {
      logger.error('Error rendering dashboard:', error);
      next(error);
    }
  }

  /**
   * JSON endpoint for real-time polling or client-side chart refresh
   * Route: GET /api/v1/dashboard/analytics or /dashboard/analytics
   */
  async getAnalyticsApi(req, res, next) {
    try {
      const tenant = req.tenant;
      if (!tenant) {
        return res.status(400).json({ success: false, message: 'Tenant context required' });
      }

      const analytics = await dashboardService.getDashboardMetrics(tenant, req.user);
      return res.json({
        success: true,
        tenantId: tenant.id,
        instituteType: tenant.instituteType,
        analytics,
      });
    } catch (error) {
      logger.error('Error fetching dashboard analytics API:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

module.exports = new DashboardController();
