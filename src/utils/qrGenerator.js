/**
 * QR Generator Utility (Re-exported from qrService for backward compatibility)
 */

const {
  qrService,
  generateQRCodeDataURI,
  generateQRCodeSVG,
} = require('../services/qrService');

module.exports = {
  qrService,
  generateQRCodeDataURI,
  generateQRCodeSVG,
};
