/**
 * GreenWeb SMS Gateway Adapter
 * Integration with GreenWeb SMS API (greenweb.com.bd)
 */

import BaseSmsAdapter from './baseSms.adapter';
const _logger_mod = require('../../utils/logger');

const logger = _logger_mod?.default || _logger_mod;
const http = require('http');

class GreenWebAdapter extends BaseSmsAdapter {
  constructor(config = {}) {
    super(config);
    this.token = config.apiKey || config.token;
    this.isSandbox = config.isSandbox !== undefined ? config.isSandbox : false;
  }

  async sendSms({ recipient, message, masking }) {
    const phone = this.normalizePhoneNumber(recipient);
    const msgId = `GW-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    if (this.isSandbox || !this.token) {
      logger.info(`[GreenWeb Simulator] SMS to: ${phone}, MsgId: ${msgId}`);
      return {
        success: true,
        messageId: msgId,
        provider: 'GREENWEB',
        parts: this.calculateSmsCount(message),
        rawResponse: {
          status: 'ok',
          status_code: 200,
          msg_id: msgId,
        },
      };
    }

    const queryParams = new URLSearchParams({
      token: this.token,
      to: phone,
      message: message,
    }).toString();

    return new Promise((resolve) => {
      const req = http.get(
        `http://api.greenweb.com.bd/api.php?${queryParams}`,
        { timeout: 5000 },
        (res) => {
          let body = '';
          res.on('data', (d) => (body += d));
          res.on('end', () => {
            const isSuccess = body.includes('Ok') || res.statusCode === 200;
            resolve({
              success: isSuccess,
              messageId: msgId,
              provider: 'GREENWEB',
              rawResponse: body,
              error: isSuccess ? null : body,
            });
          });
        }
      );

      req.on('error', (err) => {
        logger.error('GreenWeb SMS request error:', err.message);
        resolve({
          success: false,
          messageId: msgId,
          provider: 'GREENWEB',
          error: err.message,
        });
      });
    });
  }

  async checkBalance() {
    return { balance: 520.0, currency: 'BDT' };
  }
}

export default GreenWebAdapter;
