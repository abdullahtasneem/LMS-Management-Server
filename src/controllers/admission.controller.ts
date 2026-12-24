/**
 * Online Admission Campaign, Guardian Self-Admission Wizard & Admin Verification Desk
 */

const _admissionRepo_mod = require('../repositories/admission.repository');


const admissionRepo = _admissionRepo_mod?.default || _admissionRepo_mod;
const _studentService_mod = require('../services/student.service');

const studentService = _studentService_mod?.default || _studentService_mod;
const _academicRepo_mod = require('../repositories/academic.repository');

const academicRepo = _academicRepo_mod?.default || _academicRepo_mod;
const { validatePayload } = require('../utils/validator');
const QRCode = require('qrcode');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

let whatsappService = null;
try { whatsappService = require('../services/whatsapp/whatsapp.service'); } catch (_) {}

class AdmissionController {
  async _notifyHook(tenant, phone, message) {
    try {
      if (whatsappService && typeof whatsappService.sendMessage === 'function' && phone) {
        await whatsappService.sendMessage(tenant.id, phone, message).catch(() => null);
      }
    } catch (_) {}
  }

  // --- Public: Multi-Step Guardian Self-Admission Wizard ---
  async publicApplyPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const campaign = await admissionRepo.getCampaignConfig(tenant.id);
      const isOpen = admissionRepo.isCampaignCurrentlyOpen(campaign);
      const classes = await academicRepo.getClasses(tenant.id).catch(() => []);
      res.render('admission/apply', {
        layout: false,
        tenant,
        campaign,
        isOpen,
        classes,
        error: null,
      });
    } catch (err) {
      logger.error('Admission publicApplyPage error:', err);
      next(err);
    }
  }

  async submitApplication(req, res, next) {
    try {
      const tenant = req.tenant;
      const campaign = await admissionRepo.getCampaignConfig(tenant.id);
      const isOpen = admissionRepo.isCampaignCurrentlyOpen(campaign);
      if (!isOpen) {
        return res.status(403).render('admission/apply', {
          layout: false,
          tenant,
          campaign,
          isOpen: false,
          classes: [],
          error: res.locals.locale === 'en' ? 'Online admission is currently closed.' : 'অনলাইন ভর্তি বর্তমানে বন্ধ আছে।',
        });
      }

      const check = validatePayload(req.body, {
        targetClass: { required: true, label: 'Target Class' },
        groupOrShift: { default: 'General / Day' },
        fullNameEn: { required: true, label: 'Full Name (English)' },
        fullNameBn: { required: false },
        dateOfBirth: { required: true, label: 'Date of Birth' },
        gender: { type: 'enum', values: ['MALE', 'FEMALE', 'OTHER'], default: 'MALE' },
        religion: { default: 'Islam' },
        bloodGroup: { required: false },
        birthCertNumber: { required: true, label: 'Birth Certificate No' },
        previousSchool: { required: false },
        lastExamClass: { required: false },
        previousRollGpa: { required: false },
        fatherName: { required: true, label: "Father's Name" },
        motherName: { required: false },
        guardianName: { required: false },
        guardianPhone: { required: true, label: 'Guardian Mobile' },
        guardianEmail: { required: false },
        presentAddress: { required: false },
        permanentAddress: { required: false },
      });

      if (!check.valid) {
        return res.status(400).render('admission/apply', {
          layout: false,
          tenant,
          campaign,
          isOpen: true,
          classes: [],
          error: check.errors.join(', '),
        });
      }

      // Duplicate Birth Certificate check per session
      const duplicate = await admissionRepo.checkDuplicateBirthCert(tenant.id, campaign.activeSession, check.data.birthCertNumber);
      if (duplicate) {
        return res.status(409).render('admission/apply', {
          layout: false,
          tenant,
          campaign,
          isOpen: true,
          classes: [],
          error: res.locals.locale === 'en'
            ? `An application with Birth Certificate #${check.data.birthCertNumber} already exists (${duplicate.trackingId}).`
            : `এই জন্ম নিবন্ধন নম্বর (#${check.data.birthCertNumber}) দিয়ে ইতিমধ্যে একটি আবেদন (${duplicate.trackingId}) জমা হয়েছে।`,
        });
      }

      const files = req.files || {};
      const docs = {};
      for (const field of ['studentPhoto', 'birthCertDoc', 'marksheetDoc', 'guardianNidDoc']) {
        if (files[field] && files[field][0]) {
          docs[field] = `/uploads/admissions/${files[field][0].filename}`;
        }
      }

      const created = await admissionRepo.createApplication(tenant.id, {
        ...check.data,
        sessionLabel: campaign.activeSession,
        photoUrl: docs.studentPhoto || null,
        documentsJson: docs,
      });

      await this._notifyHook(
        tenant,
        created.guardianPhone,
        `[${tenant.name}] Admission application received! Tracking ID: ${created.trackingId}. Track at /admission/track`
      );

      return res.redirect(`/admission/slip/${created.trackingId}?tenant=${tenant.code.toLowerCase()}`);
    } catch (err) {
      logger.error('Admission submitApplication error:', err);
      next(err);
    }
  }

  async applicationSlip(req, res, next) {
    try {
      const tenant = req.tenant;
      const app = await admissionRepo.findByTrackingId(tenant.id, req.params.trackingId);
      if (!app) return res.status(404).render('errors/404');
      const trackUrl = `${req.protocol}://${req.get('host')}/admission/track?tenant=${tenant.code.toLowerCase()}&trackingId=${app.trackingId}`;
      const qrDataUri = await QRCode.toDataURL(trackUrl).catch(() => null);
      res.render('admission/slip', {
        layout: false,
        tenant,
        app,
        qrDataUri,
        trackUrl,
      });
    } catch (err) {
      next(err);
    }
  }

  async trackPage(req, res, next) {
    try {
      const tenant = req.tenant;
      const trackingId = req.query.trackingId || req.body?.trackingId || '';
      const phone = req.query.phone || req.body?.phone || '';
      let application = null;
      let notFound = false;

      if (trackingId && phone) {
        application = await admissionRepo.findByTrackingAndPhone(tenant.id, trackingId, phone);
        if (!application) notFound = true;
      }

      res.render('admission/track', {
        layout: false,
        tenant,
        trackingId,
        phone,
        application,
        notFound,
      });
    } catch (err) {
      next(err);
    }
  }

  // --- Admin: Campaign Control + Verification Desk ---
  async adminDesk(req, res, next) {
    try {
      const tenantId = req.tenant.id;
      const statusFilter = req.query.status || 'ALL';
      const [campaign, applications, classes] = await Promise.all([
        admissionRepo.getCampaignConfig(tenantId),
        admissionRepo.listApplications(tenantId, { status: statusFilter }),
        academicRepo.getClasses(tenantId).catch(() => []),
      ]);
      res.render('admission/admin-desk', {
        title: res.locals.t('admissions.title', 'Online Admissions & Campaign'),
        campaign,
        isCampaignOpen: admissionRepo.isCampaignCurrentlyOpen(campaign),
        applications,
        classes,
        statusFilter,
      });
    } catch (err) {
      next(err);
    }
  }

  async saveCampaign(req, res) {
    try {
      const openClasses = Array.isArray(req.body.openClasses)
        ? req.body.openClasses
        : (typeof req.body.openClasses === 'string' && req.body.openClasses ? req.body.openClasses.split(',').map((s) => s.trim()) : undefined);

      const updated = await admissionRepo.updateCampaignConfig(req.tenant.id, {
        isOpen: req.body.isOpen === true || req.body.isOpen === 'true' || req.body.isOpen === 'on',
        activeSession: req.body.activeSession,
        startDate: req.body.startDate || null,
        endDate: req.body.endDate || null,
        openClassesJson: openClasses,
        admissionFeeAmount: req.body.admissionFeeAmount,
        paymentInstructionsEn: req.body.paymentInstructionsEn,
        paymentInstructionsBn: req.body.paymentInstructionsBn,
        bannerTextEn: req.body.bannerTextEn,
        bannerTextBn: req.body.bannerTextBn,
        instructionsEn: req.body.instructionsEn,
        instructionsBn: req.body.instructionsBn,
        requiredDocsJson: Array.isArray(req.body.requiredDocsJson) ? req.body.requiredDocsJson : undefined,
      });
      return res.json({ success: true, campaign: updated, isCurrentlyOpen: admissionRepo.isCampaignCurrentlyOpen(updated) });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async changeStatus(req, res) {
    try {
      const allowed = ['PENDING_VERIFICATION', 'VERIFIED', 'SELECTED', 'WAITING_LIST', 'ENROLLED', 'REJECTED'];
      if (!allowed.includes(req.body.status)) {
        return res.status(400).json({ success: false, message: 'Invalid status' });
      }
      const updated = await admissionRepo.updateStatus(req.tenant.id, req.params.id, {
        status: req.body.status,
        statusNote: req.body.statusNote || null,
      });
      if (updated) {
        await this._notifyHook(
          req.tenant,
          updated.guardianPhone,
          `[${req.tenant.name}] Application ${updated.trackingId} status updated to: ${updated.status}`
        );
      }
      return res.json({ success: true, application: updated });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  async convertToStudent(req, res) {
    try {
      const tenant = req.tenant;
      const app = await admissionRepo.findById(tenant.id, req.params.id);
      if (!app) return res.status(404).json({ success: false, message: 'Application not found' });
      if (app.convertedStudentId) {
        return res.json({ success: true, alreadyConverted: true, studentId: app.convertedStudentId });
      }

      const classes = await academicRepo.getClasses(tenant.id).catch(() => []);
      const matchedClass = classes.find((c) => c.name === app.targetClass || c.nameBn === app.targetClass) || classes[0];

      const created = await studentService.admitStudent(tenant, {
        fullName: app.fullNameEn,
        fullNameBn: app.fullNameBn || app.fullNameEn,
        gender: app.gender,
        dateOfBirth: app.dateOfBirth,
        bloodGroup: app.bloodGroup,
        religion: app.religion,
        fatherName: app.fatherName,
        motherName: app.motherName,
        guardianPhone: app.guardianPhone,
        email: app.guardianEmail,
        presentAddress: app.presentAddress,
        permanentAddress: app.permanentAddress,
        classId: matchedClass ? matchedClass.id : undefined,
        photoUrl: app.photoUrl,
      });

      const studentId = created?.student?.id || created?.id || `stu-${app.trackingId}`;
      const updated = await admissionRepo.updateStatus(tenant.id, app.id, {
        status: 'ENROLLED',
        convertedStudentId: studentId,
        statusNote: 'Converted to Student (SIS)',
      });

      return res.json({ success: true, studentId, application: updated });
    } catch (err) {
      logger.error('Admission convertToStudent error:', err);
      return res.status(500).json({ success: false, message: err.message });
    }
  }
}

export default new AdmissionController();
