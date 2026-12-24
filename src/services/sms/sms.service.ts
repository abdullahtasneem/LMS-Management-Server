/**
 * SMS Service
 * Orchestrates template rendering, SMS balance deduction, and gateway dispatching.
 */

const _SmsFactory_mod = require('./sms.factory');


const SmsFactory = _SmsFactory_mod?.default || _SmsFactory_mod;
const _communicationRepository_mod = require('../../repositories/communication.repository');

const communicationRepository = _communicationRepository_mod?.default || _communicationRepository_mod;
const { formatBdPhoneNumber, isValidBdPhoneNumber } = require('../../utils/phoneFormatter');
const _logger_mod = require('../../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class SmsService {
  /**
   * Replace {{variable}} tags in template string
   */
  renderTemplate(templateString, variables = {}) {
    if (!templateString) return '';
    return templateString.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
      return variables[key] !== undefined ? String(variables[key]) : match;
    });
  }

  /**
   * Send raw SMS text (automatically formats to E.164 8801XXXXXXXXX)
   */
  async sendSms(tenantId, { recipient, message, masking, studentName, eventType = 'CUSTOM_BROADCAST' }) {
    try {
      const config = await communicationRepository.getConfig(tenantId);
      if (!config.smsEnabled) {
        logger.warn(`SMS is disabled for tenant: ${tenantId}`);
        const errorMsg = 'SMS service is disabled in tenant settings.';
        const log = await communicationRepository.createMessageLog({
          tenantId,
          channel: 'SMS',
          provider: config.smsProvider || 'DISABLED',
          eventType,
          recipient: recipient || 'N/A',
          studentName: studentName || null,
          messageBody: message || '',
          status: 'FAILED',
          errorMessage: errorMsg,
          providerResponse: { error: errorMsg },
        });
        return { success: false, error: errorMsg, logId: log.id };
      }

      // Check remaining SMS balance
      if (Number(config.smsBalance) <= 0) {
        logger.warn(`Insufficient SMS balance for tenant: ${tenantId}`);
        const errorMsg = 'Insufficient SMS balance. Please recharge.';
        const log = await communicationRepository.createMessageLog({
          tenantId,
          channel: 'SMS',
          provider: config.smsProvider,
          eventType,
          recipient: recipient || 'N/A',
          studentName: studentName || null,
          messageBody: message || '',
          status: 'FAILED',
          errorMessage: errorMsg,
          providerResponse: { error: errorMsg },
        });
        return { success: false, error: errorMsg, logId: log.id };
      }

      // Automatically format phone number to international E.164: 8801XXXXXXXXX
      const formattedRecipient = formatBdPhoneNumber(recipient, false);
      if (!isValidBdPhoneNumber(formattedRecipient)) {
        logger.warn(`Invalid Bangladeshi phone number for SMS: ${recipient}`);
        const errorMsg = `Invalid Bangladeshi mobile number: ${recipient}. Must be a valid 11-digit mobile number.`;
        const log = await communicationRepository.createMessageLog({
          tenantId,
          channel: 'SMS',
          provider: config.smsProvider,
          eventType,
          recipient: recipient || 'N/A',
          studentName: studentName || null,
          messageBody: message || '',
          status: 'FAILED',
          errorMessage: errorMsg,
          providerResponse: { error: errorMsg },
        });
        return { success: false, error: errorMsg, logId: log.id };
      }

      const adapter = SmsFactory.create(config.smsProvider, {
        apiKey: config.smsApiKey,
        username: config.smsUsername,
        password: config.smsPassword,
        senderId: masking || config.smsSenderId,
        isSandbox: config.smsProvider === 'SANDBOX',
      });

      const result = await adapter.sendSms({
        recipient: formattedRecipient,
        message,
        masking: masking || config.smsSenderId,
      });

      // Deduct balance (estimated 0.35 BDT per SMS part)
      const cost = (result.parts || 1) * 0.35;
      await communicationRepository.deductSmsBalance(tenantId, cost);

      // Log communication attempt (MessageLog)
      const log = await communicationRepository.createMessageLog({
        tenantId,
        channel: 'SMS',
        provider: result.provider || config.smsProvider,
        eventType,
        recipient: formattedRecipient,
        studentName: studentName || null,
        messageBody: message,
        status: result.success ? 'SENT' : 'FAILED',
        responseCode: result.messageId,
        providerResponse: result.rawResponse || result,
        errorMessage: result.error,
      });

      return {
        ...result,
        recipient: formattedRecipient,
        logId: log.id,
      };
    } catch (error) {
      logger.error('Error in SmsService.sendSms:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send SMS using saved template
   */
  async sendCustomSms(tenantId, recipient, message, masking) {
    return await this.sendSms(tenantId, { recipient, message, masking, eventType: 'CUSTOM_BROADCAST' });
  }

  async sendTemplatedSms(tenantId, { eventType, recipient, variables = {}, locale = 'bn', masking }) {
    try {
      const template = await communicationRepository.getTemplate(tenantId, eventType, 'SMS');
      const templateText = locale === 'en' ? (template?.templateEn || template?.templateBn) : (template?.templateBn || template?.templateEn);

      const message = this.renderTemplate(templateText, variables);
      return this.sendSms(tenantId, {
        recipient,
        message,
        masking,
        eventType,
      });
    } catch (error) {
      logger.error('Error in sendTemplatedSms:', error);
      return { success: false, error: error.message };
    }
  }
}

export default new SmsService();
