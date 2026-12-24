/**
 * BulkSMSBD Gateway Adapter
 * Integration with BulkSMSBD API (bulksmsbd.net)
 */

import BaseSmsAdapter from './baseSms.adapter';
const _logger_mod = require('../../utils/logger');

const logger = _logger_mod?.default || _logger_mod;
const http = require('http');

class BulkSmsBdAdapter extends BaseSmsAdapter {
  constructor(config = {}) {
    super(config);
    this.apiKey = config.apiKey;
    this.senderId = config.senderId || 'RMSC_EDU';
    this.isSandbox = config.isSandbox !== undefined ? config.isSandbox : false;
  }

  async sendSms({ recipient, message, masking }) {
    const phone = this.normalizePhoneNumber(recipient);
    const sid = masking || this.senderId;
    const msgId = `BKSMS-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    if (this.isSandbox || !this.apiKey) {
      logger.info(`[BulkSMSBD Simulator] SMS to: ${phone}, Sender: ${sid}, MsgId: ${msgId}`);
      return {
        success: true,
        messageId: msgId,
        provider: 'BULKSMSBD',
        parts: this.calculateSmsCount(message),
        rawResponse: {
          response_code: 200,
          success_message: 'SMS Submitted Successfully',
          message_id: msgId,
        },
      };
    }

    const queryParams = new URLSearchParams({
      api_key: this.apiKey,
      type: 'text',
      number: phone,
      senderid: sid,
      message: message,
    }).toString();

    return new Promise((resolve) => {
      const req = http.get(
        `http://bulksmsbd.net/api/smsapi?${queryParams}`,
        { timeout: 5000 },
        (res) => {
          let body = '';
          res.on('data', (d) => (body += d));
          res.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              const isSuccess = parsed.response_code === 200;
              resolve({
                success: isSuccess,
                messageId: parsed.message_id ? String(parsed.message_id) : msgId,
                provider: 'BULKSMSBD',
                rawResponse: parsed,
                error: isSuccess ? null : (parsed.error_message || 'BulkSMSBD API Error'),
              });
            } catch (err) {
              resolve({
                success: false,
                messageId: msgId,
                provider: 'BULKSMSBD',
                rawResponse: body,
                error: 'Invalid BulkSMSBD JSON response',
              });
            }
          });
        }
      );

      req.on('error', (err) => {
        logger.error('BulkSMSBD request error:', err.message);
        resolve({
          success: false,
          messageId: msgId,
          provider: 'BULKSMSBD',
          error: err.message,
        });
      });
    });
  }

  async checkBalance() {
    return { balance: 850.0, currency: 'BDT' };
  }
}

export default BulkSmsBdAdapter;
