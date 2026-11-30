/**
 * Base SMS Adapter Interface
 */

class BaseSmsAdapter {
  constructor(config = {}) {
    this.config = config;
  }

  /**
   * Send SMS
   * @param {Object} params
   * @param {string} params.recipient - BD phone number (e.g. 01712000000)
   * @param {string} params.message - SMS text content
   * @param {string} [params.masking] - Sender ID / Masking name
   * @returns {Promise<{success: boolean, messageId: string, provider: string, rawResponse: any, error?: string}>}
   */
  async sendSms({ recipient, message, masking }) {
    throw new Error('sendSms method must be implemented by adapter subclass');
  }

  /**
   * Check remaining SMS balance from gateway
   * @returns {Promise<{balance: number, currency: string}>}
   */
  async checkBalance() {
    return { balance: 0, currency: 'BDT' };
  }

  /**
   * Clean and normalize Bangladeshi mobile number to standard format
   * @param {string} phone
   * @returns {string} 11 digit e.g. "01712000000" or international "+8801712000000"
   */
  normalizePhoneNumber(phone) {
    if (!phone) return '';
    let cleaned = phone.replace(/[^0-9+]/g, '');
    if (cleaned.startsWith('+88')) {
      cleaned = cleaned.substring(3);
    } else if (cleaned.startsWith('88')) {
      cleaned = cleaned.substring(2);
    }
    // Prepend leading zero if missing for 10-digit input
    if (cleaned.length === 10 && cleaned.startsWith('1')) {
      cleaned = '0' + cleaned;
    }
    return cleaned;
  }

  /**
   * Calculate SMS parts count based on encoding (Unicode Bangla vs ASCII GSM)
   */
  calculateSmsCount(text) {
    if (!text) return 1;
    // Check if contains non-ASCII characters (Bangla Unicode)
    const isUnicode = /[^\u0000-\u007f]/.test(text);
    const length = text.length;
    if (isUnicode) {
      if (length <= 70) return 1;
      return Math.ceil(length / 67);
    } else {
      if (length <= 160) return 1;
      return Math.ceil(length / 153);
    }
  }
}

module.exports = BaseSmsAdapter;
