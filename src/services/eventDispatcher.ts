/**
 * Event-Driven Webhook & Communication Dispatcher
 * Dispatches structured events asynchronously across SMS, WhatsApp, and n8n webhooks.
 */

const _smsService_mod = require('./sms/sms.service');


const smsService = _smsService_mod?.default || _smsService_mod;
const _whatsAppService_mod = require('./whatsapp/whatsapp.service');

const whatsAppService = _whatsAppService_mod?.default || _whatsAppService_mod;
const _n8nWebhookService_mod = require('./webhook/n8nWebhook.service');

const n8nWebhookService = _n8nWebhookService_mod?.default || _n8nWebhookService_mod;
const _tenantRepository_mod = require('../repositories/tenant.repository');

const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
const _studentRepository_mod = require('../repositories/student.repository');

const studentRepository = _studentRepository_mod?.default || _studentRepository_mod;
const {
  formatBdPhoneNumber,
  isValidBdPhoneNumber,
  resolveStudentRecipientPhone,
  extractRecipientDetails,
} = require('../utils/phoneFormatter');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class EventDispatcher {
  /**
   * Main asynchronous dispatch method
   * Non-blocking: executes via setImmediate so HTTP callers are never delayed.
   */
  dispatch(event, tenantId, payload = {}) {
    // Fire asynchronously
    setImmediate(async () => {
      try {
        await this._processEvent(event, tenantId, payload);
      } catch (err) {
        logger.error(`Error processing event ${event} for tenant ${tenantId}:`, err);
      }
    });

    return { queued: true, event, tenantId, timestamp: new Date() };
  }

  /**
   * Resolves genuine recipient phone number and metadata dynamically from student record
   * Strictly avoids any hardcoded default phone numbers.
   */
  async _resolveRecipient(tenantId, payload) {
    let candidate = payload.guardianPhone || payload.phone || payload.recipient;
    let guardianName = payload.guardianName || null;
    let studentName = payload.studentName || null;
    let className = payload.className || null;
    let roll = payload.roll || payload.rollNumber || null;

    // 1. If explicit valid BD phone was provided
    if (candidate && isValidBdPhoneNumber(candidate)) {
      return {
        phone: formatBdPhoneNumber(candidate, false),
        guardianName: guardianName || 'অভিভাবক',
        studentName: studentName || 'শিক্ষার্থী',
        className: className || '—',
        roll: roll || '—',
      };
    }

    // 2. Dynamic lookup from database via studentId
    if (payload.studentId) {
      try {
        const student = await studentRepository.findByIdWithDetails(tenantId, payload.studentId);
        if (student) {
          const details = extractRecipientDetails(student);
          const resolvedPhone = resolveStudentRecipientPhone(student, { target: payload.target || 'GUARDIAN' });

          return {
            phone: resolvedPhone || null,
            guardianName: guardianName || details.guardianName,
            studentName: studentName || details.studentName,
            className: className || details.className,
            roll: roll || details.rollNumber,
          };
        }
      } catch (err) {
        logger.error(`[Event Dispatcher] Error resolving student recipient for studentId ${payload.studentId}:`, err);
      }
    }

    return {
      phone: null,
      guardianName: guardianName || 'অভিভাবক',
      studentName: studentName || 'শিক্ষার্থী',
      className: className || '—',
      roll: roll || '—',
    };
  }

  /**
   * Internal processor handling specific event types
   */
  async _processEvent(event, tenantId, payload) {
    const cleanEvent = event.toLowerCase().trim();
    const tenant = await tenantRepository.findById(tenantId);
    const instituteName = tenant ? (tenant.nameBn || tenant.name) : 'RizeX EduCloud';

    logger.info(`[Event Dispatcher] Handling '${cleanEvent}' for tenant: ${tenant ? tenant.code : tenantId}`);

    // Resolve genuine recipient phone dynamically
    const recipient = await this._resolveRecipient(tenantId, payload);
    const phone = recipient.phone;
    const studentName = recipient.studentName;
    const guardianName = recipient.guardianName;
    const className = recipient.className || payload.className || '—';
    const roll = recipient.roll || payload.roll || '—';

    // Enrich payload with institute metadata and resolved details
    const variables = {
      institute_name: instituteName,
      ...payload,
      phone: phone || '',
      guardianPhone: phone || '',
      studentName,
      guardianName,
      className,
      roll,
    };

    const enrichedPayload = {
      ...payload,
      phone: phone || null,
      guardianPhone: phone || null,
      studentName,
      guardianName,
      className,
      roll,
    };

    if (!phone) {
      logger.warn(`[Event Dispatcher] No valid Bangladeshi recipient phone resolved for '${cleanEvent}' (Student: ${studentName}, Tenant: ${tenantId}). Skipping direct SMS/WhatsApp dispatch.`);
    }

    switch (cleanEvent) {
      // 1. Student Absentee Alert
      case 'student.absent': {
        // A. SMS Dispatch
        if (phone) {
          await smsService.sendTemplatedSms(tenantId, {
            eventType: 'STUDENT_ABSENT',
            recipient: phone,
            variables,
          });

          // B. WhatsApp Dispatch
          await whatsAppService.sendMessage(tenantId, {
            recipient: phone,
            text: `সম্মানিত অভিভাবক, আপনার সন্তান ${studentName} (রোল: ${roll}, শ্রেণি: ${className}) আজ (${payload.date || 'আজ'}) ক্লাসে অনুপস্থিত রয়েছে। - ${instituteName}`,
            eventType: 'STUDENT_ABSENT',
            studentName,
          });
        }

        // C. n8n Webhook Dispatch
        await n8nWebhookService.dispatchEvent(tenantId, 'STUDENT_ABSENT', enrichedPayload);
        break;
      }

      // 2. Fee Invoice Generated
      case 'fee.invoice_generated': {
        if (phone) {
          await smsService.sendTemplatedSms(tenantId, {
            eventType: 'FEE_INVOICE_GENERATED',
            recipient: phone,
            variables,
          });

          await whatsAppService.sendMessage(tenantId, {
            recipient: phone,
            text: `সম্মানিত অভিভাবক, ${studentName}-এর ${payload.month || ''} মাসের ফি ৳${payload.totalAmount} নির্ধারিত হয়েছে। পরিশোধের শেষ তারিখ: ${payload.dueDate}। অনলাইনে জমা দিন: ${payload.paymentUrl || ''} - ${instituteName}`,
            eventType: 'FEE_INVOICE_GENERATED',
            studentName,
          });
        }

        await n8nWebhookService.dispatchEvent(tenantId, 'FEE_INVOICE_GENERATED', enrichedPayload);
        break;
      }

      // 3. Fee Payment Received & Receipt Confirmation
      case 'fee.payment_received': {
        if (phone) {
          await smsService.sendTemplatedSms(tenantId, {
            eventType: 'FEE_PAYMENT_RECEIVED',
            recipient: phone,
            variables,
          });

          await whatsAppService.sendMessage(tenantId, {
            recipient: phone,
            text: `ফি প্রাপ্তি নিশ্চিতকরণ: ${studentName}-এর অনুকূলে ৳${payload.amount} সফলভাবে জমা হয়েছে। রসিদ নং: ${payload.receiptNumber}। রসিদ দেখুন: ${payload.receiptUrl || ''} - ${instituteName}`,
            eventType: 'FEE_PAYMENT_RECEIVED',
            studentName,
            pdfUrl: payload.receiptUrl || null,
          });
        }

        await n8nWebhookService.dispatchEvent(tenantId, 'FEE_PAYMENT_RECEIVED', enrichedPayload);
        break;
      }

      // 4. Overdue Fee Reminder
      case 'fee.defaulter_reminder': {
        if (phone) {
          await smsService.sendTemplatedSms(tenantId, {
            eventType: 'FEE_DEFAULTER_REMINDER',
            recipient: phone,
            variables,
          });

          await whatsAppService.sendMessage(tenantId, {
            recipient: phone,
            text: `জরুরি তাগাদা নোটিশ: ${studentName}-এর বকেয়া ফি ৳${payload.dueBalance} দ্রুত পরিশোধের অনুরোধ করা হচ্ছে। অনলাইন পেমেন্ট লিংক: ${payload.paymentUrl || ''} - ${instituteName}`,
            eventType: 'FEE_DEFAULTER_REMINDER',
            studentName,
          });
        }

        await n8nWebhookService.dispatchEvent(tenantId, 'FEE_DEFAULTER_REMINDER', enrichedPayload);
        break;
      }

      // 5. Exam Result Published
      case 'exam.result_published': {
        if (phone) {
          await smsService.sendTemplatedSms(tenantId, {
            eventType: 'EXAM_RESULT_PUBLISHED',
            recipient: phone,
            variables,
          });

          await whatsAppService.sendMessage(tenantId, {
            recipient: phone,
            text: `ফলাফল প্রকাশ: ${studentName}-এর ${payload.examName || 'টার্মিনাল'} পরীক্ষার ফলাফল প্রকাশিত হয়েছে। জিপিএ: ${payload.gpa || '—'}, গ্রেড: ${payload.grade || '—'}। বিস্তারিত ফলাফল: ${payload.reportCardUrl || ''} - ${instituteName}`,
            eventType: 'EXAM_RESULT_PUBLISHED',
            studentName,
            pdfUrl: payload.reportCardUrl || null,
          });
        }

        await n8nWebhookService.dispatchEvent(tenantId, 'EXAM_RESULT_PUBLISHED', enrichedPayload);
        break;
      }

      // 6. Live Online Class Started (Mode A / Mode B)
      case 'live_class.started': {
        if (phone) {
          await whatsAppService.sendMessage(tenantId, {
            recipient: phone,
            text: `লাইভ ক্লাস শুরু হয়েছে: ${payload.subjectName || ''} (${payload.topic || ''}) — শিক্ষক: ${payload.teacherName || ''}। জয়েন করুন: ${payload.joinUrl || ''} - ${instituteName}`,
            eventType: 'LIVE_CLASS_STARTED',
            studentName,
          });
        }

        await n8nWebhookService.dispatchEvent(tenantId, 'LIVE_CLASS_STARTED', enrichedPayload);
        break;
      }

      // 7. Official Notice Published on Letterhead
      case 'notice.published': {
        await n8nWebhookService.dispatchEvent(tenantId, 'NOTICE_PUBLISHED', {
          ...enrichedPayload,
          title: payload.title,
          memoNumber: payload.memoNumber,
          verifyUrl: payload.verifyUrl,
          printUrl: payload.printUrl,
        });
        break;
      }

      default:
        logger.warn(`Unknown event type in EventDispatcher: ${event}`);
        await n8nWebhookService.dispatchEvent(tenantId, event.toUpperCase().replace(/\./g, '_'), enrichedPayload);
        break;
    }
  }
}

export default new EventDispatcher();
