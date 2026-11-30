/**
 * SMS Gateway Adapter Factory
 */

const SslWirelessAdapter = require('./sslWireless.adapter');
const BulkSmsBdAdapter = require('./bulkSmsBd.adapter');
const GreenWebAdapter = require('./greenWeb.adapter');
const SandboxSmsAdapter = require('./sandbox.adapter');

class SmsFactory {
  static create(provider, config = {}) {
    const cleanProvider = (provider || 'SANDBOX').toUpperCase();
    switch (cleanProvider) {
      case 'SSL_WIRELESS':
        return new SslWirelessAdapter(config);
      case 'BULKSMSBD':
        return new BulkSmsBdAdapter(config);
      case 'GREENWEB':
        return new GreenWebAdapter(config);
      case 'SANDBOX':
      default:
        return new SandboxSmsAdapter(config);
    }
  }
}

module.exports = SmsFactory;
