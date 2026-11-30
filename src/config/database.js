/**
 * Database client configuration using Prisma ORM
 */

const { PrismaClient } = require('@prisma/client');
const logger = require('../utils/logger');

let prisma = null;

if (process.env.DB_DISABLED !== 'true') {
  try {
    if (process.env.NODE_ENV === 'production') {
      prisma = new PrismaClient({
        log: ['error', 'warn'],
      });
    } else {
      if (!global.__prisma) {
        global.__prisma = new PrismaClient({
          log: ['error'],
        });
      }
      prisma = global.__prisma;
    }
  } catch (err) {
    logger.warn('Prisma initialization skipped');
  }
}

/**
 * Verifies database connectivity on bootstrap
 */
async function testDbConnection() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    logger.info('Database connected successfully via Prisma');
    return true;
  } catch (error) {
    logger.error('Database connection test failed:', error.message);
    return false;
  }
}

module.exports = {
  prisma,
  testDbConnection,
};
