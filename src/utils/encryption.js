/**
 * Security & Encryption Utility
 * AES-256-GCM authenticated encryption for storing tenant-specific
 * payment gateway credentials (bKash appSecret, Nagad private key, SSLCommerz storePassword).
 */

const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96 bits for GCM
const TAG_LENGTH = 16; // 128 bits auth tag

function getMasterKey(customKey) {
  const secret = customKey || process.env.ENCRYPTION_SECRET || process.env.JWT_SECRET || 'rizex-default-secret-salt-key-32b';
  return crypto.createHash('sha256').update(String(secret)).digest();
}

/**
 * Encrypts a plaintext string into a combined hex string (iv:tag:ciphertext)
 * @param {string} text Plaintext to encrypt
 * @param {string} [customKey] Optional custom key
 * @returns {string} Hex encoded ciphertext
 */
function encrypt(text, customKey = null) {
  if (!text) return '';
  const key = getMasterKey(customKey);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(String(text), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypts an encrypted hex string back into plaintext
 * @param {string} encryptedString Combined iv:tag:ciphertext string
 * @param {string} [customKey] Optional custom key
 * @returns {string} Decrypted plaintext
 */
function decrypt(encryptedString, customKey = null) {
  if (!encryptedString || !encryptedString.includes(':')) return '';
  const parts = encryptedString.split(':');
  if (parts.length !== 3) return '';

  const [ivHex, tagHex, encryptedText] = parts;
  const key = getMasterKey(customKey);
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

module.exports = {
  encrypt,
  decrypt,
};
