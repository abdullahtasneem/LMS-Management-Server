/**
 * Communication Repository
 * Manages tenant SMS/WhatsApp/n8n configuration, templates, and communication logs.
 * Includes encryption for sensitive gateway credentials and in-memory seed catalog.
 */

const { prisma } = require('../config/database');
const { encrypt, decrypt } = require('../utils/encryption');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Default notification templates for all Bangladeshi educational events
const DEFAULT_TEMPLATES = [
  {
    eventType: 'STUDENT_ABSENT',
    channel: 'SMS',
    name: 'অনুপস্থিতি বার্তা (Absent Alert)',
    templateBn: 'সম্মানিত অভিভাবক, আপনার সন্তান {{student_name}} (রোল: {{roll}}, শ্রেণি: {{class_name}}) আজ {{date}} তারিখে ক্লাসে অনুপস্থিত। - {{institute_name}}',
    templateEn: 'Dear Parent, your child {{student_name}} (Roll: {{roll}}, Class: {{class_name}}) is absent today ({{date}}). - {{institute_name}}',
    variables: ['student_name', 'roll', 'class_name', 'date', 'institute_name'],
  },
  {
    eventType: 'FEE_INVOICE_GENERATED',
    channel: 'SMS',
    name: 'ফি নির্ধারণ বিজ্ঞপ্তি (New Invoice Alert)',
    templateBn: 'সম্মানিত অভিভাবক, {{student_name}}-এর {{month}} মাসের ফি ৳{{total_amount}} নির্ধারিত হয়েছে। পরিশোধের শেষ তারিখ: {{due_date}}। ঘরে বসে বিকাশ/নগদে ফি দিতে: {{payment_url}} - {{institute_name}}',
    templateEn: 'Dear Parent, fee invoice of BDT {{total_amount}} for {{student_name}} has been generated. Due date: {{due_date}}. Pay online: {{payment_url}} - {{institute_name}}',
    variables: ['student_name', 'month', 'total_amount', 'due_date', 'payment_url', 'institute_name'],
  },
  {
    eventType: 'FEE_PAYMENT_RECEIVED',
    channel: 'SMS',
    name: 'ফি প্রাপ্তি রশিদ (Payment Receipt Confirmation)',
    templateBn: 'ফি প্রাপ্তি নিশ্চিতকরণ: {{student_name}}-এর অনুকূলে ৳{{amount}} সফলভাবে গৃহীত হয়েছে। মানি রিসিট নং: {{receipt_number}}। রসিদ ডাউনলোড লিংক: {{receipt_url}} - {{institute_name}}',
    templateEn: 'Payment Confirmation: BDT {{amount}} received for {{student_name}}. Receipt No: {{receipt_number}}. Download receipt: {{receipt_url}} - {{institute_name}}',
    variables: ['student_name', 'amount', 'receipt_number', 'receipt_url', 'institute_name'],
  },
  {
    eventType: 'FEE_DEFAULTER_REMINDER',
    channel: 'SMS',
    name: 'বকেয়া ফি তাগাদা বার্তা (Overdue Fee Reminder)',
    templateBn: 'জরুরি নোটিশ: {{student_name}}-এর বকেয়া ফি ৳{{due_balance}} দ্রুত পরিশোধের বিনীত অনুরোধ করা হচ্ছে। বিলম্বে জরিমানা ধার্য হতে পারে। অনলাইন লিংক: {{payment_url}} - {{institute_name}}',
    templateEn: 'Urgent Notice: Outstanding fee of BDT {{due_balance}} for {{student_name}} is overdue. Please pay at your earliest: {{payment_url}} - {{institute_name}}',
    variables: ['student_name', 'due_balance', 'payment_url', 'institute_name'],
  },
  {
    eventType: 'EXAM_RESULT_PUBLISHED',
    channel: 'SMS',
    name: 'পরীক্ষার ফলাফল প্রকাশ (Exam Result Alert)',
    templateBn: 'ফলাফল প্রকাশ: {{student_name}}-এর {{exam_name}} পরীক্ষার ফলাফল প্রকাশিত হয়েছে। অর্জিত জিপিএ: {{gpa}}, গ্রেড: {{grade}}। ডিজিটাল মার্কশিট: {{report_card_url}} - {{institute_name}}',
    templateEn: 'Result Alert: Result of {{exam_name}} for {{student_name}} is published. GPA: {{gpa}}, Grade: {{grade}}. View report: {{report_card_url}} - {{institute_name}}',
    variables: ['student_name', 'exam_name', 'gpa', 'grade', 'report_card_url', 'institute_name'],
  },
];

// In-memory mock storage for zero-dependency offline mode
const SEED_CONFIGS = new Map([
  [
    'ten-school-001',
    {
      id: 'comm-cfg-001',
      tenantId: 'ten-school-001',
      smsProvider: 'SANDBOX',
      smsEnabled: true,
      smsSenderId: 'RMSC_EDU',
      smsApiKey: 'ssl_live_sandbox_token_rmsc',
      smsUsername: 'rmsc_sms_user',
      smsPassword: 'rmsc_sms_password',
      smsBalance: 1250.0,
      whatsappEnabled: true,
      whatsappProvider: 'META_CLOUD',
      whatsappPhoneId: '1099238472910',
      whatsappWabaId: 'waba_99210291',
      whatsappToken: 'eaab_meta_graph_whatsapp_sample_token',
      whatsappN8nWebhookUrl: 'https://n8n.rizexems.com/webhook/whatsapp-bridge',
      n8nEnabled: true,
      n8nBaseWebhookUrl: 'https://n8n.rizexems.com/webhook/edu-events',
      n8nWebhookSecret: 'sec_n8n_rmsc_998822',
      n8nEventUrls: {
        STUDENT_ABSENT: 'https://n8n.rizexems.com/webhook/absent-alert',
        FEE_INVOICE_GENERATED: 'https://n8n.rizexems.com/webhook/fee-invoice',
        FEE_PAYMENT_RECEIVED: 'https://n8n.rizexems.com/webhook/fee-receipt',
        FEE_DEFAULTER_REMINDER: 'https://n8n.rizexems.com/webhook/fee-defaulter',
        EXAM_RESULT_PUBLISHED: 'https://n8n.rizexems.com/webhook/exam-result',
      },
    },
  ],
  [
    'ten-college-002',
    {
      id: 'comm-cfg-002',
      tenantId: 'ten-college-002',
      smsProvider: 'BULKSMSBD',
      smsEnabled: true,
      smsSenderId: 'RIC_COLLEGE',
      smsApiKey: 'bulk_sms_api_key_sample',
      smsBalance: 850.0,
      whatsappEnabled: true,
      whatsappProvider: 'N8N_BRIDGE',
      whatsappPhoneId: '2099238472911',
      whatsappWabaId: 'waba_ric_9921',
      whatsappToken: 'eaab_meta_graph_whatsapp_ric',
      whatsappN8nWebhookUrl: 'https://n8n.rizexems.com/webhook/college-events',
      n8nEnabled: true,
      n8nBaseWebhookUrl: 'https://n8n.rizexems.com/webhook/college-events',
      n8nWebhookSecret: 'sec_n8n_ric_223344',
      n8nEventUrls: {},
    },
  ],
  [
    'ten-alia-003',
    {
      id: 'comm-cfg-003',
      tenantId: 'ten-alia-003',
      smsProvider: 'SANDBOX',
      smsEnabled: true,
      smsSenderId: 'AHAM_MAD',
      smsBalance: 980.0,
      whatsappEnabled: false,
      n8nEnabled: true,
      n8nBaseWebhookUrl: 'https://n8n.rizexems.com/webhook/alia-events',
      n8nWebhookSecret: 'sec_n8n_aham_4455',
      n8nEventUrls: {},
    },
  ],
  [
    'ten-qawmi-004',
    {
      id: 'comm-cfg-004',
      tenantId: 'ten-qawmi-004',
      smsProvider: 'SANDBOX',
      smsEnabled: true,
      smsSenderId: 'DARUL_ULOOM',
      smsBalance: 1500.0,
      whatsappEnabled: true,
      whatsappPhoneId: '4099238472914',
      whatsappWabaId: 'waba_qawmi_44',
      whatsappToken: 'eaab_meta_graph_whatsapp_qawmi',
      n8nEnabled: true,
      n8nBaseWebhookUrl: 'https://n8n.rizexems.com/webhook/qawmi-events',
      n8nWebhookSecret: 'sec_n8n_qawmi_7788',
      n8nEventUrls: {},
    },
  ],
]);

const SEED_TEMPLATES = new Map();
// Initialize default templates for each seed tenant
['ten-school-001', 'ten-college-002', 'ten-alia-003', 'ten-qawmi-004'].forEach((tid) => {
  const tList = DEFAULT_TEMPLATES.map((tmpl, idx) => ({
    id: `tmpl-${tid}-${idx}`,
    tenantId: tid,
    ...tmpl,
    isActive: true,
  }));
  SEED_TEMPLATES.set(tid, tList);
});

const SEED_LOGS = [
  {
    id: 'log-001',
    tenantId: 'ten-school-001',
    channel: 'SMS',
    provider: 'SANDBOX',
    eventType: 'STUDENT_ABSENT',
    recipient: '8801819000001',
    messageBody: 'সম্মানিত অভিভাবক, আপনার সন্তান তাহমিদুর রহমান (রোল: ১, শ্রেণি: দশম শ্রেণি) আজ ২৪ নভেম্বর ২০২৬ ক্লাসে অনুপস্থিত।',
    status: 'DELIVERED',
    responseCode: 'SBX-179553801-001',
    sentAt: new Date(Date.now() - 3600000),
  },
  {
    id: 'log-002',
    tenantId: 'ten-school-001',
    channel: 'N8N_WEBHOOK',
    provider: 'N8N_WEBHOOK',
    eventType: 'FEE_PAYMENT_RECEIVED',
    recipient: 'https://n8n.rizexems.com/webhook/fee-receipt',
    messageBody: '{"event":"fee.payment_received","invoiceId":"inv-sch-001","receiptNumber":"RCT-RMSC-2026-0813","amount":500}',
    status: 'DELIVERED',
    responseCode: '200',
    sentAt: new Date(Date.now() - 1800000),
  },
  {
    id: 'log-003',
    tenantId: 'ten-school-001',
    channel: 'WHATSAPP',
    provider: 'WHATSAPP_CLOUD',
    eventType: 'FEE_INVOICE_GENERATED',
    recipient: '8801819000001',
    messageBody: 'সম্মানিত অভিভাবক, তাহমিদুর রহমান-এর ফেব্রুয়ারি ২০২৬ মাসের ফি ৳১৮০০ নির্ধারিত হয়েছে।',
    status: 'DELIVERED',
    responseCode: 'wamid.HBgLMTc5...',
    sentAt: new Date(Date.now() - 900000),
  },
];

class CommunicationRepository {
  /**
   * Get communication configuration for tenant with decrypted credentials
   */
  async getConfig(tenantId) {
    try {
      if (process.env.DB_DISABLED !== 'true' && prisma && prisma.communicationConfig) {
        const config = await prisma.communicationConfig.findUnique({
          where: { tenantId },
        });
        if (config) {
          return {
            ...config,
            whatsappProvider: config.whatsappProvider || 'META_CLOUD',
            whatsappN8nWebhookUrl: config.whatsappN8nWebhookUrl || null,
            smsApiKey: config.smsApiKeyEncrypted ? decrypt(config.smsApiKeyEncrypted) : null,
            smsUsername: config.smsUsernameEncrypted ? decrypt(config.smsUsernameEncrypted) : null,
            smsPassword: config.smsPasswordEncrypted ? decrypt(config.smsPasswordEncrypted) : null,
            whatsappToken: config.whatsappTokenEncrypted ? decrypt(config.whatsappTokenEncrypted) : null,
          };
        }
      }
    } catch (err) {
      logger.debug('DB communicationConfig query fallback:', err.message);
    }

    return (
      SEED_CONFIGS.get(tenantId) || {
        tenantId,
        smsProvider: 'SANDBOX',
        smsEnabled: true,
        smsSenderId: 'RMSC_EDU',
        smsBalance: 1000.0,
        whatsappEnabled: false,
        whatsappProvider: 'META_CLOUD',
        whatsappN8nWebhookUrl: null,
        n8nEnabled: true,
        n8nBaseWebhookUrl: 'https://n8n.rizexems.com/webhook/events',
        n8nWebhookSecret: 'sec_rizex_sample_secret',
        n8nEventUrls: {},
      }
    );
  }

  /**
   * Upsert tenant communication configuration
   */
  async saveConfig(tenantId, data) {
    const encryptedData = {
      smsProvider: data.smsProvider,
      smsEnabled: data.smsEnabled !== undefined ? Boolean(data.smsEnabled) : true,
      smsSenderId: data.smsSenderId,
      smsApiKeyEncrypted: data.smsApiKey ? encrypt(data.smsApiKey) : undefined,
      smsUsernameEncrypted: data.smsUsername ? encrypt(data.smsUsername) : undefined,
      smsPasswordEncrypted: data.smsPassword ? encrypt(data.smsPassword) : undefined,
      whatsappEnabled: data.whatsappEnabled !== undefined ? Boolean(data.whatsappEnabled) : false,
      whatsappProvider: data.whatsappProvider || 'META_CLOUD',
      whatsappPhoneId: data.whatsappPhoneId,
      whatsappWabaId: data.whatsappWabaId,
      whatsappTokenEncrypted: data.whatsappToken ? encrypt(data.whatsappToken) : undefined,
      whatsappN8nWebhookUrl: data.whatsappN8nWebhookUrl || undefined,
      n8nEnabled: data.n8nEnabled !== undefined ? Boolean(data.n8nEnabled) : true,
      n8nBaseWebhookUrl: data.n8nBaseWebhookUrl,
      n8nWebhookSecret: data.n8nWebhookSecret,
      n8nEventUrls: data.n8nEventUrls || {},
    };

    try {
      if (process.env.DB_DISABLED !== 'true' && prisma && prisma.communicationConfig) {
        return await prisma.communicationConfig.upsert({
          where: { tenantId },
          update: encryptedData,
          create: { tenantId, ...encryptedData },
        });
      }
    } catch (err) {
      logger.debug('DB saveConfig fallback:', err.message);
    }

    // In-memory update
    const existing = await this.getConfig(tenantId);
    const updated = {
      ...existing,
      ...data,
      smsEnabled: data.smsEnabled !== undefined ? Boolean(data.smsEnabled) : existing.smsEnabled,
      whatsappEnabled: data.whatsappEnabled !== undefined ? Boolean(data.whatsappEnabled) : existing.whatsappEnabled,
      n8nEnabled: data.n8nEnabled !== undefined ? Boolean(data.n8nEnabled) : existing.n8nEnabled,
    };
    SEED_CONFIGS.set(tenantId, updated);
    return updated;
  }

  /**
   * Deduct SMS balance
   */
  async deductSmsBalance(tenantId, amount) {
    try {
      if (process.env.DB_DISABLED !== 'true' && prisma && prisma.communicationConfig) {
        return await prisma.communicationConfig.update({
          where: { tenantId },
          data: { smsBalance: { decrement: amount } },
        });
      }
    } catch (err) {
      logger.debug('DB deductSmsBalance fallback:', err.message);
    }

    const cfg = await this.getConfig(tenantId);
    cfg.smsBalance = Math.max(0, Number(cfg.smsBalance) - Number(amount));
    SEED_CONFIGS.set(tenantId, cfg);
    return cfg;
  }

  /**
   * Get single template for an event type and channel
   */
  async getTemplate(tenantId, eventType, channel = 'SMS') {
    try {
      if (process.env.DB_DISABLED !== 'true' && prisma && prisma.notificationTemplate) {
        const tmpl = await prisma.notificationTemplate.findUnique({
          where: {
            tenantId_eventType_channel: { tenantId, eventType, channel },
          },
        });
        if (tmpl) return tmpl;
      }
    } catch (err) {
      logger.debug('DB getTemplate fallback:', err.message);
    }

    const list = SEED_TEMPLATES.get(tenantId) || [];
    const found = list.find((t) => t.eventType === eventType && t.channel === channel);
    if (found) return found;

    return DEFAULT_TEMPLATES.find((t) => t.eventType === eventType && t.channel === channel);
  }

  /**
   * List all templates for tenant
   */
  async getTemplates(tenantId) {
    try {
      if (process.env.DB_DISABLED !== 'true' && prisma && prisma.notificationTemplate) {
        const list = await prisma.notificationTemplate.findMany({
          where: { tenantId },
        });
        if (list.length > 0) return list;
      }
    } catch (err) {
      logger.debug('DB getTemplates fallback:', err.message);
    }

    return SEED_TEMPLATES.get(tenantId) || DEFAULT_TEMPLATES;
  }

  /**
   * Upsert notification template
   */
  async saveTemplate(tenantId, { eventType, channel = 'SMS', templateBn, templateEn, name }) {
    try {
      if (process.env.DB_DISABLED !== 'true' && prisma && prisma.notificationTemplate) {
        return await prisma.notificationTemplate.upsert({
          where: {
            tenantId_eventType_channel: { tenantId, eventType, channel },
          },
          update: { templateBn, templateEn, name },
          create: { tenantId, eventType, channel, templateBn, templateEn, name },
        });
      }
    } catch (err) {
      logger.debug('DB saveTemplate fallback:', err.message);
    }

    const list = SEED_TEMPLATES.get(tenantId) || [];
    const idx = list.findIndex((t) => t.eventType === eventType && t.channel === channel);
    const tmplObj = {
      id: idx >= 0 ? list[idx].id : `tmpl-${Date.now()}`,
      tenantId,
      eventType,
      channel,
      name: name || eventType,
      templateBn,
      templateEn,
      isActive: true,
    };
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...tmplObj };
    } else {
      list.push(tmplObj);
    }
    SEED_TEMPLATES.set(tenantId, list);
    return tmplObj;
  }

  /**
   * Create communication / message audit log (MessageLog)
   */
  async createLog(data) {
    return this.createMessageLog(data);
  }

  async createMessageLog(data) {
    const now = new Date();
    const rawStatus = String(data.status || 'SENT').toUpperCase();
    const standardizedStatus = (rawStatus === 'DELIVERED' || rawStatus === 'SENT' || rawStatus === 'SUCCESS') ? 'SENT' : 'FAILED';

    const logItem = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tenantId: data.tenantId,
      channel: data.channel,
      provider: data.provider || 'UNKNOWN',
      recipient: data.recipient,
      studentName: data.studentName || null,
      eventType: data.eventType || 'CUSTOM_BROADCAST',
      messageBody: data.messageBody || '',
      pdfUrl: data.pdfUrl || null,
      status: standardizedStatus,
      responseCode: data.responseCode ? String(data.responseCode) : null,
      providerResponse: data.providerResponse || data.rawResponse || null,
      rawResponse: data.rawResponse || data.providerResponse || null,
      errorMessage: data.errorMessage || null,
      sentAt: now,
      timestamp: now,
    };

    try {
      if (process.env.DB_DISABLED !== 'true' && prisma) {
        if (prisma.messageLog) {
          await prisma.messageLog.create({
            data: {
              id: logItem.id,
              tenantId: logItem.tenantId,
              channel: logItem.channel,
              provider: logItem.provider,
              recipient: logItem.recipient,
              studentName: logItem.studentName,
              eventType: logItem.eventType,
              messageBody: logItem.messageBody,
              pdfUrl: logItem.pdfUrl,
              status: logItem.status,
              responseCode: logItem.responseCode,
              providerResponse: logItem.providerResponse,
              errorMessage: logItem.errorMessage,
              timestamp: now,
            },
          });
        }
        if (prisma.communicationLog) {
          await prisma.communicationLog.create({
            data: {
              id: logItem.id,
              tenantId: logItem.tenantId,
              channel: logItem.channel,
              provider: logItem.provider,
              eventType: logItem.eventType,
              recipient: logItem.recipient,
              messageBody: logItem.messageBody,
              status: logItem.status === 'SENT' ? 'DELIVERED' : 'FAILED',
              responseCode: logItem.responseCode,
              rawResponse: logItem.rawResponse,
              errorMessage: logItem.errorMessage,
              sentAt: now,
            },
          });
        }
        return logItem;
      }
    } catch (err) {
      logger.debug('DB createMessageLog fallback:', err.message);
    }

    SEED_LOGS.unshift(logItem);
    return logItem;
  }

  /**
   * Query communication / message audit logs with filters & pagination
   */
  async getLogs(tenantId, filters = {}) {
    return this.getMessageLogs(tenantId, filters);
  }

  async getMessageLogs(tenantId, { channel, eventType, provider, status, search, page = 1, limit = 20 } = {}) {
    try {
      if (process.env.DB_DISABLED !== 'true' && prisma && prisma.messageLog) {
        const where = { tenantId };
        if (channel) where.channel = channel;
        if (eventType) where.eventType = eventType;
        if (provider) where.provider = provider;
        if (status) where.status = status;
        if (search) {
          where.OR = [
            { recipient: { contains: search } },
            { messageBody: { contains: search } },
            { studentName: { contains: search } },
          ];
        }

        const [total, logs] = await Promise.all([
          prisma.messageLog.count({ where }),
          prisma.messageLog.findMany({
            where,
            orderBy: { timestamp: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
          }),
        ]);

        return { total, page, totalPages: Math.ceil(total / limit), logs };
      }
    } catch (err) {
      logger.debug('DB getMessageLogs fallback:', err.message);
    }

    let filtered = SEED_LOGS.filter((l) => l.tenantId === tenantId);
    if (channel) filtered = filtered.filter((l) => l.channel === channel);
    if (eventType) filtered = filtered.filter((l) => l.eventType === eventType);
    if (provider) filtered = filtered.filter((l) => l.provider === provider);
    if (status) {
      const targetStatus = status.toUpperCase();
      filtered = filtered.filter((l) => l.status === targetStatus || (targetStatus === 'SENT' && l.status === 'DELIVERED'));
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (l) =>
          l.recipient.includes(q) ||
          (l.messageBody && l.messageBody.toLowerCase().includes(q)) ||
          (l.studentName && l.studentName.toLowerCase().includes(q))
      );
    }

    const total = filtered.length;
    const start = (page - 1) * limit;
    const logs = filtered.slice(start, start + limit).map((l) => ({
      ...l,
      timestamp: l.timestamp || l.sentAt || new Date(),
      status: (l.status === 'DELIVERED' || l.status === 'SENT') ? 'SENT' : 'FAILED',
      providerResponse: l.providerResponse || l.rawResponse || null,
    }));
    return { total, page, totalPages: Math.ceil(total / limit) || 1, logs };
  }
}

export default new CommunicationRepository();
