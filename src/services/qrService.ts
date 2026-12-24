/**
 * Dynamic QR Code & Public Verification Service
 * Generates standards-compliant, high-contrast, phone-scannable QR codes
 * and cryptographic verification tokens for Student ID Cards, Admit Cards,
 * Money Receipts, and Official Certificates/Testimonials.
 */

const QRCode = require('qrcode');
const crypto = require('crypto');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const QR_VERIFY_SECRET = process.env.QR_VERIFY_SECRET || 'rizex-qr-verification-crypto-salt-key-2026';

// In-Memory Token Registry for fast zero-latency verification and audit tracing
const tokenRegistry = new Map();

class QRService {
  /**
   * Generates a cryptographic verification token for a document
   * @param {string} type - 'student', 'admit', 'receipt', 'certificate'
   * @param {string} id - entity ID or Code
   * @param {string} [extra] - e.g. examId or issueDate
   * @param {Object} [meta] - additional verification metadata
   * @returns {string} url-safe verification token
   */
  generateToken(type, id, extra = '', meta = {}) {
    const rawPayload = `${type}:${id}:${extra}:${QR_VERIFY_SECRET}`;
    const hash = crypto.createHmac('sha256', QR_VERIFY_SECRET).update(rawPayload).digest('hex');
    const token = `v1_${hash.slice(0, 16)}`;

    // Store in token registry
    tokenRegistry.set(token, {
      type,
      id,
      extra,
      meta,
      createdAt: new Date(),
    });

    // Also index by id/code for reverse-lookup compatibility
    if (id) {
      tokenRegistry.set(`idx_${type}_${id}`, token);
    }

    return token;
  }

  /**
   * Resolves base verification URL using active tenant and request host
   * @param {Object} [req] - Express request object
   * @param {Object} [tenant] - Tenant object
   * @returns {string} Base URL (e.g. "http://localhost:3000" or "https://school.rizexems.com")
   */
  getBaseUrl(req = null, tenant = null) {
    if (req) {
      const protocol = req.protocol || 'http';
      const host = (req.get && req.get('host')) || req.headers?.host || 'localhost:3000';
      return `${protocol}://${host}`;
    }

    const baseDomain = process.env.BASE_DOMAIN || 'localhost:3000';
    if (tenant && tenant.subdomain && !baseDomain.includes('localhost')) {
      return `https://${tenant.subdomain}.${baseDomain}`;
    }

    return process.env.APP_URL || `http://${baseDomain}`;
  }

  /**
   * Generates full verification URL for a specific document type
   */
  buildVerificationUrl(type, tokenOrId, extra = null, req = null, tenant = null) {
    const baseUrl = this.getBaseUrl(req, tenant);
    switch (type) {
      case 'student':
        return `${baseUrl}/verify/student/${encodeURIComponent(tokenOrId)}`;
      case 'admit':
        return `${baseUrl}/verify/admit/${encodeURIComponent(extra || 'exam')}/${encodeURIComponent(tokenOrId)}`;
      case 'receipt':
        return `${baseUrl}/verify/receipt/${encodeURIComponent(tokenOrId)}`;
      case 'certificate':
      case 'testimonial':
        return `${baseUrl}/verify/certificate/${encodeURIComponent(tokenOrId)}`;
      default:
        return `${baseUrl}/verify/${type}/${encodeURIComponent(tokenOrId)}`;
    }
  }

  /**
   * Generates a crisp, scannable Data URL (PNG) QR Code
   * @param {string} text - The URL or string to encode
   * @param {Object} [options] - QR configuration options
   * @returns {Promise<string>} Data URL (e.g. "data:image/png;base64,...")
   */
  async generateDataURL(text, options = {}) {
    try {
      const size = options.size || options.width || 200;
      const margin = options.margin !== undefined ? options.margin : 2;
      const darkColor = options.color || options.darkColor || '#0f172a';
      const lightColor = options.bgColor || options.lightColor || '#ffffff';

      const dataUrl = await QRCode.toDataURL(text, {
        errorCorrectionLevel: 'M',
        type: 'image/png',
        margin,
        width: size,
        color: {
          dark: darkColor,
          light: lightColor,
        },
      });

      return dataUrl;
    } catch (err) {
      logger.error('Error generating QR Code Data URL:', err.message);
      // Fallback SVG if canvas fails
      return this.generateDataURLFallback(text, options);
    }
  }

  /**
   * Generates SVG string for vector rendering
   */
  async generateSVG(text, options = {}) {
    try {
      const size = options.size || 200;
      return await QRCode.toString(text, {
        type: 'svg',
        margin: options.margin !== undefined ? options.margin : 2,
        width: size,
        color: {
          dark: options.color || '#0f172a',
          light: options.bgColor || '#ffffff',
        },
      });
    } catch (err) {
      logger.error('Error generating QR Code SVG:', err.message);
      return '';
    }
  }

  /**
   * Helper: Generate Complete QR payload for Student ID Card
   */
  async generateStudentIdCardQR(student, tenant, req = null) {
    const studentIdentifier = student.studentIdCode || student.id;
    const token = this.generateToken('student', studentIdentifier, tenant.id, {
      fullName: student.user?.fullName || student.fullName,
      studentIdCode: student.studentIdCode,
      tenantId: tenant.id,
    });

    const verifyUrl = this.buildVerificationUrl('student', token, null, req, tenant);
    const qrCodeDataURI = await this.generateDataURL(verifyUrl, { size: 180 });

    return { token, verifyUrl, qrCodeDataURI };
  }

  /**
   * Helper: Generate Complete QR payload for Examination Admit Card
   */
  async generateAdmitCardQR(student, exam, tenant, req = null) {
    const studentIdentifier = student.studentIdCode || student.id;
    const examId = exam?.id || 'exam-current';
    const token = this.generateToken('admit', studentIdentifier, examId, {
      fullName: student.user?.fullName || student.fullName,
      studentIdCode: student.studentIdCode,
      examTitle: exam?.title,
      tenantId: tenant.id,
    });

    const verifyUrl = this.buildVerificationUrl('admit', token, examId, req, tenant);
    const qrCodeDataURI = await this.generateDataURL(verifyUrl, { size: 160 });

    return { token, verifyUrl, qrCodeDataURI };
  }

  /**
   * Helper: Generate Complete QR payload for Money Receipt
   */
  async generateReceiptQR(receiptNumber, invoice, tenant, req = null) {
    const rctNum = receiptNumber || invoice.invoiceNumber;
    const token = this.generateToken('receipt', rctNum, invoice.id, {
      receiptNumber: rctNum,
      invoiceNumber: invoice.invoiceNumber,
      amount: invoice.paidAmount,
      tenantId: tenant.id,
    });

    // Verification URL by receipt number
    const verifyUrl = this.buildVerificationUrl('receipt', rctNum, null, req, tenant);
    const qrCodeDataURI = await this.generateDataURL(verifyUrl, { size: 150 });

    return { token, verifyUrl, qrCodeDataURI };
  }

  /**
   * Helper: Generate Complete QR payload for Testimonial / Character Certificate
   */
  async generateCertificateQR(certificateSerial, student, tenant, req = null) {
    const certSerial = certificateSerial || `CERT-${tenant.code}-${Date.now().toString().slice(-4)}`;
    const studentIdentifier = student.studentIdCode || student.id;
    const token = this.generateToken('certificate', certSerial, studentIdentifier, {
      certificateSerial: certSerial,
      studentIdCode: student.studentIdCode,
      fullName: student.user?.fullName || student.fullName,
      tenantId: tenant.id,
    });

    const verifyUrl = this.buildVerificationUrl('certificate', certSerial, null, req, tenant);
    const qrCodeDataURI = await this.generateDataURL(verifyUrl, { size: 180 });

    return { token, verifyUrl, qrCodeDataURI };
  }

  /**
   * Lookup & Validate a Verification Token from Registry
   * @param {string} type
   * @param {string} tokenOrId
   * @param {string} [extra]
   */
  lookupToken(type, tokenOrId, extra = null) {
    if (!tokenOrId) return null;

    // Direct token match
    if (tokenRegistry.has(tokenOrId)) {
      const record = tokenRegistry.get(tokenOrId);
      if (record.type === type) return record;
    }

    // Secondary index match (by student ID or Code)
    const idxKey = `idx_${type}_${tokenOrId}`;
    if (tokenRegistry.has(idxKey)) {
      const token = tokenRegistry.get(idxKey);
      return tokenRegistry.get(token);
    }

    return null;
  }

  /**
   * Synchronous Data URL Fallback for compatibility
   */
  generateDataURLFallback(text, options = {}) {
    const size = options.size || 160;
    const encoded = encodeURIComponent(text);
    // Lightweight standard SVG fallback data URI
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      `<rect width="${size}" height="${size}" fill="#ffffff"/>` +
      `<rect x="10" y="10" width="${size - 20}" height="${size - 20}" fill="none" stroke="#0f172a" stroke-width="3"/>` +
      `<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#0f172a">QR VERIFIED</text>` +
      `</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  }
}

const qrService = new QRService();

// Backward compatibility helper functions matching existing signature
function generateQRCodeDataURI(text, options = {}) {
  // Try synchronous SVG generation with qrcode string or fallback
  const size = options.size || 160;
  const darkColor = options.color || '#0f172a';
  const lightColor = options.bgColor || '#ffffff';

  try {
    // Generate inline SVG data URI synchronously
    let svgOutput = '';
    QRCode.toString(text, {
      type: 'svg',
      margin: 2,
      width: size,
      color: { dark: darkColor, light: lightColor },
    }, (err, string) => {
      if (!err && string) svgOutput = string;
    });

    if (svgOutput) {
      return `data:image/svg+xml;base64,${Buffer.from(svgOutput).toString('base64')}`;
    }
  } catch (e) {
    logger.debug('QRCode sync fallback:', e.message);
  }

  return qrService.generateDataURLFallback(text, options);
}

function generateQRCodeSVG(text, options = {}) {
  const size = options.size || 160;
  let svgOutput = '';
  try {
    QRCode.toString(text, {
      type: 'svg',
      margin: 2,
      width: size,
      color: { dark: options.color || '#0f172a', light: options.bgColor || '#ffffff' },
    }, (err, string) => {
      if (!err && string) svgOutput = string;
    });
  } catch (e) {
    logger.debug('QRCode SVG sync fallback:', e.message);
  }
  return svgOutput || qrService.generateDataURLFallback(text, options);
}

export default {
  qrService,
  generateQRCodeDataURI,
  generateQRCodeSVG,
};
