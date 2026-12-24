/**
 * Sandbox / Local Simulation SMS Adapter
 * Provides zero-cost, ultra-fast test simulation for development and verification.
 */

import BaseSmsAdapter from './baseSms.adapter';
const _logger_mod = require('../../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class SandboxSmsAdapter extends BaseSmsAdapter {
  constructor(config = {}) {
    super(config);
    this.senderId = config.senderId || 'RMSC_DEMO';
  }

  async sendSms({ recipient, message, masking }) {
    const phone = this.normalizePhoneNumber(recipient);
    const sid = masking || this.senderId;
    const parts = this.calculateSmsCount(message);
    const messageId = `SBX-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    logger.info(`[Sandbox SMS Gateway] Dispatched to: ${phone} (${parts} part(s)) | Mask: ${sid} | ID: ${messageId}`);

    return {
      success: true,
      messageId,
      provider: 'SANDBOX',
      parts,
      recipient: phone,
      masking: sid,
      rawResponse: {
        status: 'DELIVERED',
        cost: parts * 0.35, // 0.35 BDT per SMS part
        timestamp: new Date().toISOString(),
      },
    };
  }

  async checkBalance() {
    return { balance: 999.0, currency: 'BDT' };
  }
}

export default SandboxSmsAdapter;
