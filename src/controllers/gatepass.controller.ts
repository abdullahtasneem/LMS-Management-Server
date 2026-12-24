/**
 * Digital OTP Gate Pass Controller
 */

const _gatePassService_mod = require('../services/gatepass.service');


const gatePassService = _gatePassService_mod?.default || _gatePassService_mod;
const _gatePassRepository_mod = require('../repositories/gatepass.repository');

const gatePassRepository = _gatePassRepository_mod?.default || _gatePassRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const { extractRecipientDetails } = require('../utils/phoneFormatter');
const QRCode = require('qrcode');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class GatePassController {
  async index(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { status } = req.query;
      const passes = await gatePassRepository.listPasses(tenantId, { status: status || undefined });

      res.render('gatepass/index', {
        title: 'স্মার্ট গেট পাস ও ডিজিটাল সিকিউরিটি সিস্টেম',
        activeMenu: 'gatepass',
        passes,
        currentStatus: status || '',
      });
    } catch (err) {
      logger.error(`Error in GatePassController.index: ${err.message}`);
      next(err);
    }
  }

  async lookupStudent(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { studentIdCode } = req.query;
      if (!studentIdCode) {
        return res.status(400).json({ success: false, message: 'Student ID is required' });
      }

      const student = await studentRepository.findByStudentIdCode(tenantId, studentIdCode);
      if (!student) {
        return res.status(404).json({ success: false, message: 'শিক্ষার্থী পাওয়া যায়নি।' });
      }

      const recipientDetails = extractRecipientDetails(student);

      res.json({
        success: true,
        student: {
          id: student.id,
          studentIdCode: student.studentIdCode,
          fullName: recipientDetails.studentName,
          avatarUrl: student.avatarUrl,
          className: recipientDetails.className,
          rollNumber: recipientDetails.rollNumber,
          guardianName: recipientDetails.guardianName,
          guardianPhone: recipientDetails.guardianPhone || recipientDetails.studentPhone,
          guardianPhoneE164: recipientDetails.guardianPhoneE164,
          studentPhone: recipientDetails.studentPhone,
          emergencyPhone: student.emergencyPhone,
        },
      });
    } catch (err) {
      logger.error(`Error in GatePassController.lookupStudent: ${err.message}`);
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async requestOtp(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { studentIdCode, reason, reasonNotes, pickupPersonName } = req.body;

      if (!studentIdCode || !reason) {
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(400).json({ success: false, message: 'শিক্ষার্থী আইডি ও প্রস্থানের কারণ আবশ্যক।' });
        }
        req.session.flash = { error: 'শিক্ষার্থী আইডি ও প্রস্থানের কারণ আবশ্যক।' };
        return res.redirect('/gatepass');
      }

      const result = await gatePassService.requestGatePass({
        tenantId,
        tenant: req.tenant,
        studentIdCode,
        reason,
        reasonNotes,
        pickupPersonName,
        requestedBy: req.user?.fullName || 'Gate Security',
      });

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({
          success: true,
          passId: result.pass.id,
          passNumber: result.pass.passNumber,
          otpCode: result.otpCode, // For demo/sandbox testing
          guardianPhoneMasked: result.guardianPhoneMasked,
          message: `৪ ডিজিটের ওটিপি সফলভাবে অভিভাবকের ফোনে প্রেরণ করা হয়েছে (${result.guardianPhoneMasked})।`,
        });
      }

      req.session.flash = {
        success: `৪ ডিজিটের ওটিপি সফলভাবে প্রেরিত হয়েছে (${result.guardianPhoneMasked})। ওটিপি দিয়ে প্রস্থান নিশ্চিত করুন।`,
      };
      res.redirect('/gatepass');
    } catch (err) {
      logger.error(`Error in GatePassController.requestOtp: ${err.message}`);
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(400).json({ success: false, message: err.message });
      }
      next(err);
    }
  }

  async verifyOtp(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { passId, otpCode, verifiedBy } = req.body;

      if (!passId || !otpCode) {
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(400).json({ success: false, message: 'পাস আইডি ও ওটিপি আবশ্যক।' });
        }
        req.session.flash = { error: 'পাস আইডি ও ওটিপি আবশ্যক।' };
        return res.redirect('/gatepass');
      }

      const result = await gatePassService.verifyAndAuthorize(
        tenantId,
        passId,
        otpCode,
        verifiedBy || 'প্রধান নিরাপত্তা কর্মকর্তা'
      );

      if (!result.success) {
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(400).json({ success: false, message: result.message });
        }
        req.session.flash = { error: result.message };
        return res.redirect('/gatepass');
      }

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, pass: result.pass, message: result.message });
      }

      req.session.flash = { success: 'ওটিপি যাচাই সফল! ডিজিটাল গেট পাস অনুমোদিত।' };
      res.redirect(`/gatepass/${result.pass.id}/slip`);
    } catch (err) {
      logger.error(`Error in GatePassController.verifyOtp: ${err.message}`);
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(500).json({ success: false, message: err.message });
      }
      next(err);
    }
  }

  async slip(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const { id } = req.params;
      const pass = await gatePassRepository.findById(tenantId, id);

      if (!pass) {
        req.session = req.session || {};
        req.session.flash = {
          type: 'error',
          message: 'অনুরোধকৃত গেট পাস খুঁজে পাওয়া যায়নি।',
        };
        return res.redirect('/gatepass');
      }

      const verifyUrl = `${req.protocol}://${req.get('host')}/verify/gatepass/${pass.id}`;
      const qrCodeDataURI = await QRCode.toDataURL(verifyUrl, {
        width: 160,
        margin: 1,
        errorCorrectionLevel: 'M',
      });

      res.render('gatepass/slip', {
        layout: false,
        pass,
        tenant: req.tenant,
        qrCodeDataURI,
      });
    } catch (err) {
      logger.error(`Error in GatePassController.slip: ${err.message}`);
      next(err);
    }
  }

  async verifyPublic(req, res, next) {
    try {
      const { id } = req.params;
      const pass = await gatePassRepository.findById(null, id);

      if (!pass) {
        return res.render('gatepass/verify', {
          layout: false,
          pass: null,
          isValid: false,
          message: 'গেট পাসটি বৈধ নয় অথবা খুঁজে পাওয়া যায়নি।',
        });
      }

      res.render('gatepass/verify', {
        layout: false,
        pass,
        isValid: pass.status === 'APPROVED',
        message: pass.status === 'APPROVED' ? 'বৈধ ও অনুমোদিত ডিজিটাল গেট পাস' : 'অনুমোদনহীন বা অপেক্ষমাণ পাস',
      });
    } catch (err) {
      logger.error(`Error in GatePassController.verifyPublic: ${err.message}`);
      next(err);
    }
  }
}

export default new GatePassController();
