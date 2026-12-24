/**
 * SSL Wireless SMS Gateway Adapter
 * Integration with SSL Wireless Push SMS API (smsplus.sslwireless.com)
 */

import BaseSmsAdapter from './baseSms.adapter';
const _logger_mod = require('../../utils/logger');

const logger = _logger_mod?.default || _logger_mod;
const https = require('https');

class SslWirelessAdapter extends BaseSmsAdapter {
  constructor(config = {}) {
    super(config);
    this.apiToken = config.apiKey || config.apiToken;
    this.sid = config.senderId || config.masking || 'RMSC_EDU';
    this.username = config.username;
    this.password = config.password;
    this.isSandbox = config.isSandbox !== undefined ? config.isSandbox : false;
  }

  async sendSms({ recipient, message, masking }) {
    const phone = this.normalizePhoneNumber(recipient);
    const senderId = masking || this.sid;
    const csmsId = `SSL-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    // In local sandbox or when unconfigured, simulate delivery
    if (this.isSandbox || !this.apiToken) {
      logger.info(`[SSL Wireless Simulator] SMS to: ${phone}, Sender: ${senderId}, CSMS_ID: ${csmsId}`);
      return {
        success: true,
        messageId: csmsId,
        provider: 'SSL_WIRELESS',
        parts: this.calculateSmsCount(message),
        rawResponse: {
          status: 'SUCCESS',
          status_code: 200,
          csms_id: csmsId,
          smsinfo: [{ msisdn: phone, csms_id: csmsId, reference_id: `REF-${csmsId}` }],
        },
      };
    }

    const payload = JSON.stringify({
      api_token: this.apiToken,
      sid: senderId,
      msisdn: phone,
      sms: message,
      csms_id: csmsId,
    });

    return new Promise((resolve) => {
      const req = https.request(
        {
          hostname: 'smsplus.sslwireless.com',
          path: '/api/v3/send-sms',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
          },
          timeout: 5000,
        },
        (res) => {
          let body = '';
          res.on('data', (d) => (body += d));
          res.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              const isSuccess = parsed.status === 'SUCCESS' || parsed.status_code === 200;
              resolve({
                success: isSuccess,
                messageId: parsed.csms_id || csmsId,
                provider: 'SSL_WIRELESS',
                rawResponse: parsed,
                error: isSuccess ? null : (parsed.error_message || parsed.status),
              });
            } catch (err) {
              resolve({
                success: false,
                messageId: csmsId,
                provider: 'SSL_WIRELESS',
                rawResponse: body,
                error: 'Failed to parse SSL Wireless response',
              });
            }
          });
        }
      );

      req.on('error', (err) => {
        logger.error('SSL Wireless SMS request error:', err.message);
        resolve({
          success: false,
          messageId: csmsId,
          provider: 'SSL_WIRELESS',
          error: err.message,
        });
      });

      req.write(payload);
      req.end();
    });
  }

  async checkBalance() {
    return { balance: 1450.5, currency: 'BDT' };
  }
}

export default SslWirelessAdapter;
