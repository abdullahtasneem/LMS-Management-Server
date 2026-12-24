/**
 * Communication Controller
 * Handles SMS Gateway Settings, WhatsApp Cloud API, n8n Webhook Automation,
 * Dynamic Notification Templates, Interactive Dispatch Tests, and Audit Logs.
 */

const _communicationRepository_mod = require('../repositories/communication.repository');


const communicationRepository = _communicationRepository_mod?.default || _communicationRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const _smsService_mod = require('../services/sms/sms.service');

const smsService = _smsService_mod?.default || _smsService_mod;
const _whatsAppService_mod = require('../services/whatsapp/whatsapp.service');

const whatsAppService = _whatsAppService_mod?.default || _whatsAppService_mod;
const _n8nWebhookService_mod = require('../services/webhook/n8nWebhook.service');

const n8nWebhookService = _n8nWebhookService_mod?.default || _n8nWebhookService_mod;
const _cronService_mod = require('../services/cron.service');

const cronService = _cronService_mod?.default || _cronService_mod;
const {
  extractRecipientDetails,
  resolveStudentRecipientPhone,
  isValidBdPhoneNumber,
} = require('../utils/phoneFormatter');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class CommunicationController {
  /**
   * Main Communication & Automation Settings Console
   */
  async index(req, res, next) {
    try {
      const tenant = req.tenant;
      const { channel, status, eventType, search, page = 1 } = req.query;

      const [config, templates, logsData, studentsResult] = await Promise.all([
        communicationRepository.getConfig(tenant.id),
        communicationRepository.getTemplates(tenant.id),
        communicationRepository.getLogs(tenant.id, {
          channel,
          status,
          eventType,
          search,
          page: parseInt(page, 10) || 1,
          limit: 15,
        }),
        studentRepository.findStudents(tenant.id, { limit: 50 }),
      ]);

      const rawStudents = studentsResult?.students || [];
      const students = rawStudents.map((st) => {
        const details = extractRecipientDetails(st);
        return {
          id: st.id,
          studentIdCode: st.studentIdCode,
          fullName: details.studentName,
          className: details.className,
          rollNumber: details.rollNumber,
          guardianName: details.guardianName,
          guardianPhone: details.guardianPhoneE164 || '',
          guardianPhoneDisplay: details.guardianPhone || '',
          studentPhone: details.studentPhoneE164 || '',
          studentPhoneDisplay: details.studentPhone || '',
          primaryPhone: details.primaryPhoneE164 || '',
        };
      });

      res.render('settings/communication/index', {
        layout: 'layouts/main',
        title: `যোগাযোগ ও অটোমেশন ইঞ্জিন (SMS, WhatsApp, n8n) - ${tenant.name}`,
        config,
        templates,
        students,
        logs: logsData.logs,
        pagination: {
          total: logsData.total,
          page: logsData.page,
          totalPages: logsData.totalPages,
        },
        filters: { channel, status, eventType, search },
      });
    } catch (error) {
      logger.error('Error rendering communication settings:', error);
      next(error);
    }
  }

  /**
   * Save SMS Gateway settings
   */
  async saveSmsConfig(req, res, next) {
    try {
      const tenant = req.tenant;
      const { smsProvider, smsEnabled, smsSenderId, smsApiKey, smsUsername, smsPassword } = req.body;

      await communicationRepository.saveConfig(tenant.id, {
        smsProvider,
        smsEnabled: smsEnabled === 'on' || smsEnabled === 'true' || smsEnabled === true,
        smsSenderId,
        smsApiKey,
        smsUsername,
        smsPassword,
      });

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: 'SMS গেটওয়ে কনফিগারেশন সফলভাবে সংরক্ষিত হয়েছে।',
        };
      }

      res.redirect('/settings/communication');
    } catch (error) {
      logger.error('Error saving SMS config:', error);
      next(error);
    }
  }

  /**
   * Save WhatsApp Multi-Provider API settings
   */
  async saveWhatsAppConfig(req, res, next) {
    try {
      const tenant = req.tenant;
      const {
        whatsappEnabled,
        whatsappProvider,
        whatsappPhoneId,
        whatsappWabaId,
        whatsappToken,
        whatsappN8nWebhookUrl,
      } = req.body;

      await communicationRepository.saveConfig(tenant.id, {
        whatsappEnabled: whatsappEnabled === 'on' || whatsappEnabled === 'true' || whatsappEnabled === true,
        whatsappProvider: whatsappProvider || 'META_CLOUD',
        whatsappPhoneId,
        whatsappWabaId,
        whatsappToken,
        whatsappN8nWebhookUrl,
      });

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: 'WhatsApp মাল্টি-প্রোভাইডার কনফিগারেশন সফলভাবে সংরক্ষিত হয়েছে।',
        };
      }

      res.redirect('/settings/communication');
    } catch (error) {
      logger.error('Error saving WhatsApp config:', error);
      next(error);
    }
  }

  /**
   * Save n8n Webhook Automation settings
   */
  async saveN8nConfig(req, res, next) {
    try {
      const tenant = req.tenant;
      const {
        n8nEnabled,
        n8nBaseWebhookUrl,
        n8nWebhookSecret,
        url_student_absent,
        url_invoice_generated,
        url_payment_received,
        url_defaulter_reminder,
        url_result_published,
      } = req.body;

      const n8nEventUrls = {
        STUDENT_ABSENT: url_student_absent,
        FEE_INVOICE_GENERATED: url_invoice_generated,
        FEE_PAYMENT_RECEIVED: url_payment_received,
        FEE_DEFAULTER_REMINDER: url_defaulter_reminder,
        EXAM_RESULT_PUBLISHED: url_result_published,
      };

      await communicationRepository.saveConfig(tenant.id, {
        n8nEnabled: n8nEnabled === 'on' || n8nEnabled === 'true' || n8nEnabled === true,
        n8nBaseWebhookUrl,
        n8nWebhookSecret,
        n8nEventUrls,
      });

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: 'n8n অটোমেশন ওয়েবহুক সফলভাবে সংরক্ষিত হয়েছে।',
        };
      }

      res.redirect('/settings/communication');
    } catch (error) {
      logger.error('Error saving n8n config:', error);
      next(error);
    }
  }

  /**
   * Save/Update Notification Template
   */
  async saveTemplate(req, res, next) {
    try {
      const tenant = req.tenant;
      const { eventType, channel = 'SMS', name, templateBn, templateEn } = req.body;

      await communicationRepository.saveTemplate(tenant.id, {
        eventType,
        channel,
        name,
        templateBn,
        templateEn,
      });

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: `টেমপ্লেট (${eventType}) সফলভাবে আপডেট করা হয়েছে।`,
        };
      }

      res.redirect('/settings/communication');
    } catch (error) {
      logger.error('Error saving template:', error);
      next(error);
    }
  }

  /**
   * Interactive Dispatch Test: Send Test SMS
   */
  async testSms(req, res, next) {
    try {
      const tenant = req.tenant;
      const { recipient, message, masking, studentName, studentId, target } = req.body;

      let targetRecipient = recipient;
      let targetStudentName = studentName;

      if (!targetRecipient && studentId) {
        try {
          const student = await studentRepository.findByIdWithDetails(tenant.id, studentId);
          if (student) {
            targetRecipient = resolveStudentRecipientPhone(student, { target: target || 'GUARDIAN' });
            targetStudentName = targetStudentName || student.user?.fullName;
          }
        } catch (e) {
          logger.warn(`Could not resolve student recipient for test SMS: ${e.message}`);
        }
      }

      const result = await smsService.sendSms(tenant.id, {
        recipient: targetRecipient,
        message,
        masking,
        studentName: targetStudentName,
        eventType: 'CUSTOM_BROADCAST',
      });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json(result);
      }

      if (req.session) {
        req.session.flash = {
          type: result.success ? 'success' : 'error',
          message: result.success
            ? `টেস্ট SMS পাঠানো সফল হয়েছে! (ID: ${result.messageId || 'SENT'})`
            : `SMS পাঠাতে ব্যর্থ: ${result.error}`,
        };
      }

      res.redirect('/settings/communication');
    } catch (error) {
      logger.error('Error sending test SMS:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(500).json({ success: false, error: error.message });
      }
      next(error);
    }
  }

  /**
   * Interactive Dispatch Test: Send Test WhatsApp (Meta Cloud or n8n Bridge)
   */
  async testWhatsApp(req, res, next) {
    try {
      const tenant = req.tenant;
      const { recipient, message, studentName, pdfUrl, studentId, target } = req.body;

      let targetRecipient = recipient;
      let targetStudentName = studentName;

      if (!targetRecipient && studentId) {
        try {
          const student = await studentRepository.findByIdWithDetails(tenant.id, studentId);
          if (student) {
            targetRecipient = resolveStudentRecipientPhone(student, { target: target || 'GUARDIAN' });
            targetStudentName = targetStudentName || student.user?.fullName;
          }
        } catch (e) {
          logger.warn(`Could not resolve student recipient for test WhatsApp: ${e.message}`);
        }
      }

      const result = await whatsAppService.sendMessage(tenant.id, {
        recipient: targetRecipient,
        text: message,
        studentName: targetStudentName,
        pdfUrl,
        eventType: 'CUSTOM_BROADCAST',
      });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json(result);
      }

      if (req.session) {
        req.session.flash = {
          type: result.success ? 'success' : 'error',
          message: result.success
            ? `WhatsApp টেস্ট বার্তা সফলভাবে পাঠানো হয়েছে! (প্রোভাইডার: ${result.provider}, ID: ${result.messageId})`
            : `WhatsApp পাঠাতে ব্যর্থ: ${result.error}`,
        };
      }

      res.redirect('/settings/communication');
    } catch (error) {
      logger.error('Error sending test WhatsApp:', error);
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(500).json({ success: false, error: error.message });
      }
      next(error);
    }
  }

  /**
   * Interactive Dispatch Test: Trigger Test n8n Webhook
   */
  async testN8n(req, res, next) {
    try {
      const tenant = req.tenant;
      const { eventType = 'STUDENT_ABSENT', studentId, recipient, studentName } = req.body;

      let sampleData = {
        studentName: studentName || 'তাহমিদুর রহমান',
        roll: 1,
        className: 'Class 10',
        date: new Date().toISOString().split('T')[0],
        totalAmount: 1800,
        receiptNumber: 'RCT-RMSC-2026-TEST',
        phone: recipient || null,
        guardianPhone: recipient || null,
      };

      if (studentId) {
        try {
          const st = await studentRepository.findByIdWithDetails(tenant.id, studentId);
          if (st) {
            const details = extractRecipientDetails(st);
            sampleData = {
              ...sampleData,
              studentId: st.id,
              studentName: details.studentName,
              className: details.className,
              roll: details.rollNumber,
              guardianName: details.guardianName,
              phone: details.primaryPhoneE164 || recipient,
              guardianPhone: details.guardianPhoneE164 || recipient,
              studentPhone: details.studentPhoneE164,
            };
          }
        } catch (e) {
          logger.warn(`Could not resolve student details for n8n test: ${e.message}`);
        }
      }

      const result = await n8nWebhookService.dispatchEvent(tenant.id, eventType, sampleData);

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json(result);
      }

      if (req.session) {
        req.session.flash = {
          type: result.success ? 'success' : 'error',
          message: result.success
            ? `n8n টেস্ট ওয়েবহুক সফলভাবে ট্রিগার হয়েছে! (Trace ID: ${result.traceId})`
            : `n8n ট্রিগার ব্যর্থ: ${result.error || result.message}`,
        };
      }

      res.redirect('/settings/communication');
    } catch (error) {
      logger.error('Error testing n8n webhook:', error);
      next(error);
    }
  }

  /**
   * Run Defaulter Cron Check immediately on demand
   */
  async runCronDefaulters(req, res, next) {
    try {
      const tenant = req.tenant;
      const count = await cronService.triggerFeeDefaulterCheck(tenant.id);

      if (req.session) {
        req.session.flash = {
          type: 'success',
          message: `স্বয়ংক্রিয় ফি ডিফল্টার চেকার সম্পন্ন হয়েছে! ${count} জন শিক্ষার্থীর ক্ষেত্রে তাগাদা বার্তা জারি করা হয়েছে।`,
        };
      }

      res.redirect('/settings/communication');
    } catch (error) {
      logger.error('Error running defaulters cron:', error);
      next(error);
    }
  }
}

export default new CommunicationController();
