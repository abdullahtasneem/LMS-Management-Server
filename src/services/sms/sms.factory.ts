/**
 * SMS Gateway Adapter Factory
 */

const _SslWirelessAdapter_mod = require('./sslWireless.adapter');


const SslWirelessAdapter = _SslWirelessAdapter_mod?.default || _SslWirelessAdapter_mod;
const _BulkSmsBdAdapter_mod = require('./bulkSmsBd.adapter');

const BulkSmsBdAdapter = _BulkSmsBdAdapter_mod?.default || _BulkSmsBdAdapter_mod;
const _GreenWebAdapter_mod = require('./greenWeb.adapter');

const GreenWebAdapter = _GreenWebAdapter_mod?.default || _GreenWebAdapter_mod;
const _SandboxSmsAdapter_mod = require('./sandbox.adapter');

const SandboxSmsAdapter = _SandboxSmsAdapter_mod?.default || _SandboxSmsAdapter_mod;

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

export default SmsFactory;
