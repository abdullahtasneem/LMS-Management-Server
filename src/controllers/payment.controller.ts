/**
 * Payment Controller
 * Coordinates Parent/Student online checkout, bKash/Nagad/SSLCommerz API callbacks,
 * and sandbox payment simulations.
 */

const _paymentService_mod = require('../services/payment.service');


const paymentService = _paymentService_mod?.default || _paymentService_mod;
const _feeService_mod = require('../services/fee.service');

const feeService = _feeService_mod?.default || _feeService_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class PaymentController {
  /**
   * Parent / Student Public Checkout Screen
   */
  async checkout(req, res, next) {
    try {
      const tenant = req.tenant;
      const invoiceId = req.params.invoiceId;

      const [invoice, gateways] = await Promise.all([
        feeService.getInvoiceDetails(tenant.id, invoiceId),
        paymentService.getTenantGateways(tenant.id),
      ]);

      res.render('accounts/payment/checkout', {
        layout: false, // Standalone modern mobile-friendly checkout portal
        title: `অনলাইন ফি পরিশোধ - ${invoice.invoiceNumber}`,
        tenant,
        invoice,
        gateways,
      });
    } catch (error) {
      logger.error('Error loading checkout page:', error);
      next(error);
    }
  }

  /**
   * Initiate Gateway Session (bKash / Nagad / SSLCommerz)
   */
  async initiate(req, res, next) {
    try {
      const tenant = req.tenant;
      const gateway = req.params.gateway;
      const { invoiceId, payerPhone } = req.body;

      const response = await paymentService.initiatePayment(tenant, invoiceId, gateway, { payerPhone });
      return res.json(response);
    } catch (error) {
      logger.error('Payment initiation error:', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  /**
   * Universal Payment Simulation Page (for instant developer & parent checkout preview)
   */
  async simulate(req, res, next) {
    try {
      const { gateway, paymentID, orderId, sessionkey, invoiceId, amount, tenant } = req.query;

      res.render('accounts/payment/simulate', {
        layout: false,
        gateway: gateway || 'BKASH',
        paymentID: paymentID || orderId || sessionkey,
        invoiceId,
        amount,
        tenantSubdomain: tenant || 'school',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Gateway Callback / Webhook / IPN Listener
   */
  async callback(req, res, next) {
    try {
      const tenant = req.tenant;
      const gateway = req.params.gateway.toUpperCase();
      const { paymentID, orderId, sessionkey, invoiceId, trxID, status } = { ...req.query, ...req.body };

      let result;
      if (gateway === 'BKASH') {
        result = await paymentService.executeBkash(tenant, paymentID, invoiceId, trxID);
      } else if (gateway === 'NAGAD') {
        result = await paymentService.executeNagad(tenant, orderId, invoiceId, trxID);
      } else if (gateway === 'SSLCOMMERZ') {
        result = await paymentService.executeSSLCommerz(tenant, sessionkey, invoiceId);
      } else {
        throw new Error(`Unknown gateway: ${gateway}`);
      }

      req.session = req.session || {};
      req.session.flash = {
        type: 'success',
        message: `অনলাইন পেমেন্ট সফল হয়েছে! ট্রানজেকশন আইডি: ${result.trxID || result.bank_tran_id}`,
      };

      // Redirect back to invoice with success
      res.redirect(`/accounts/invoices/${invoiceId}`);
    } catch (error) {
      logger.error('Payment callback verification error:', error);
      res.status(400).render('errors/500', {
        layout: false,
        title: 'পেমেন্ট ভেরিফিকেশন ব্যর্থ',
        error,
      });
    }
  }
}

export default new PaymentController();
