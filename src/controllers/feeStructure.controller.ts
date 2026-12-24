/**
 * Fee Structure Controller (Step 23)
 * Manages Class/Marhala-Level Default Fee Configurations and Smart Propagation Sync
 * Supports Option A (New & Upcoming Only) and Option B (Update Current Unpaid Too)
 */

const _feeService_mod = require('../services/fee.service');


const feeService = _feeService_mod?.default || _feeService_mod;
const _academicService_mod = require('../services/academic.service');

const academicService = _academicService_mod?.default || _academicService_mod;
const _academicRepository_mod = require('../repositories/academic.repository');

const academicRepository = _academicRepository_mod?.default || _academicRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class FeeStructureController {
  async index(req, res, next) {
    try {
      const tenant = req.tenant || {
        id: 'ten-school-001',
        code: 'RMSC',
        name: 'Rahmat Memorial School & College',
        instituteType: 'KINDERGARTEN_HIGH_SCHOOL',
      };

      const selectedClassId = req.query.classId || '';

      // Fetch academic classes, fee heads, and class fee structures
      const [academicData, feeHeads, structures] = await Promise.all([
        academicService.getDashboardData(tenant.id, tenant.instituteType).catch(() => ({})),
        feeService.getFeeHeads(tenant.id),
        feeService.getClassFeeStructures(tenant.id, selectedClassId),
      ]);

      let classes = academicData.classes || [];
      if (!classes || classes.length === 0) {
        // Fallback to academic repo specialized seed classes
        const typeData = academicRepository.SEED_ACADEMIC_DATA
          ? academicRepository.SEED_ACADEMIC_DATA[tenant.instituteType]
          : null;
        classes = (typeData && typeData.classes) || [];
      }

      // Calculate stats
      const allStructures = await feeService.getClassFeeStructures(tenant.id);
      const uniqueClasses = [...new Set(allStructures.map(s => s.classId || s.className))];
      const tuitionStructures = allStructures.filter(s => s.feeHeadId === 'fh-02' || (s.headName && s.headName.toLowerCase().includes('tuition')));
      const avgTuition = tuitionStructures.length > 0
        ? Math.round(tuitionStructures.reduce((sum, s) => sum + Number(s.amount || 0), 0) / tuitionStructures.length)
        : 0;

      const unpaidCount = selectedClassId
        ? await feeService.getUnpaidInvoicesCountForClass(tenant.id, selectedClassId)
        : await feeService.getUnpaidInvoicesCountForClass(tenant.id, 'all');

      const stats = {
        totalStructures: allStructures.length,
        totalClasses: uniqueClasses.length || classes.length,
        activeHeads: feeHeads.length,
        avgTuition,
        unpaidInvoicesCount: unpaidCount,
      };

      res.render('accounts/fee-structure/index', {
        layout: 'layouts/main',
        title: `শ্রেণিভিত্তিক ফি কাঠামো ও স্বয়ংক্রিয় সমন্বয় - ${tenant.name}`,
        classes,
        feeHeads,
        structures,
        stats,
        selectedClassId,
        filters: { classId: selectedClassId },
      });
    } catch (error) {
      logger.error('Error rendering fee structure view:', error);
      next(error);
    }
  }

  async getJson(req, res, next) {
    try {
      const tenant = req.tenant || { id: 'ten-school-001', code: 'RMSC', instituteType: 'KINDERGARTEN_HIGH_SCHOOL' };
      const classId = req.query.classId || null;

      const [structures, feeHeads, unpaidCount] = await Promise.all([
        feeService.getClassFeeStructures(tenant.id, classId),
        feeService.getFeeHeads(tenant.id),
        classId ? feeService.getUnpaidInvoicesCountForClass(tenant.id, classId) : 0,
      ]);

      return res.json({
        success: true,
        structures,
        feeHeads,
        unpaidCount,
      });
    } catch (error) {
      logger.error('Error fetching fee structures JSON:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async store(req, res, next) {
    try {
      const tenant = req.tenant || { id: 'ten-school-001', code: 'RMSC' };
      const { feeHeadId, classId, className, classNameBn, amount, lateFeeDaily, gracePeriodDays, academicYear, description } = req.body;

      if (!feeHeadId || !classId || amount === undefined) {
        throw new Error('Fee head, class, and fee amount are required.');
      }

      const structure = await feeService.createClassFeeStructure(tenant.id, {
        feeHeadId,
        classId,
        className,
        classNameBn,
        amount: Number(amount),
        lateFeeDaily: Number(lateFeeDaily || 0),
        gracePeriodDays: parseInt(gracePeriodDays, 10) || 10,
        academicYear: academicYear || '2026',
        description,
      });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(201).json({ success: true, structure });
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: 'নতুন শ্রেণির ফি কাঠামো সফলভাবে যুক্ত হয়েছে!',
      };

      res.redirect(`/admin/accounts/fee-structure?classId=${classId}`);
    } catch (error) {
      logger.error('Error creating class fee structure:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const tenant = req.tenant || { id: 'ten-school-001', code: 'RMSC' };
      const id = req.params.id;
      const { amount, lateFeeDaily, gracePeriodDays, propagationChoice, propagation_choice, classId } = req.body;

      const choice = propagationChoice || propagation_choice || 'OPTION_A';

      const updateData = {};
      if (amount !== undefined) updateData.amount = Number(amount);
      if (lateFeeDaily !== undefined) updateData.lateFeeDaily = Number(lateFeeDaily);
      if (gracePeriodDays !== undefined) updateData.gracePeriodDays = parseInt(gracePeriodDays, 10);

      const result = await feeService.updateClassFeeStructure(tenant.id, id, updateData, choice);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json(result);
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: result.message,
      };

      const redirectClass = classId || (result.structure && result.structure.classId) || '';
      res.redirect(`/admin/accounts/fee-structure?classId=${redirectClass}`);
    } catch (error) {
      logger.error(`Error updating fee structure ${req.params.id}:`, error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  async destroy(req, res, next) {
    try {
      const tenant = req.tenant || { id: 'ten-school-001' };
      const id = req.params.id;

      const result = await feeService.deleteClassFeeStructure(tenant.id, id);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json(result);
      }

      req.session = req.session || {};
      req.session.flash = {
        type: result.success ? 'success' : 'error',
        message: result.success ? 'ফি কাঠামো সফলভাবে মুছে ফেলা হয়েছে।' : (result.message || 'ব্যর্থ হয়েছে'),
      };

      res.redirect('/admin/accounts/fee-structure');
    } catch (error) {
      logger.error(`Error deleting fee structure ${req.params.id}:`, error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      next(error);
    }
  }

  async updateFeeHeadBilling(req, res) {
    try {
      const _feeRepository_mod = require('../repositories/fee.repository');

      const feeRepository = _feeRepository_mod?.default || _feeRepository_mod;
      const updated = await feeRepository.updateFeeHeadBilling(req.params.headId, req.body);
      return res.json({ success: true, feeHead: updated, message: 'ফি খাতের বিলিং ফ্রিকোয়েন্সি ও জরিমানা আপডেট হয়েছে।' });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }
}

export default new FeeStructureController();
