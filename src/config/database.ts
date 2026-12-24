import { db, pool } from '../db';

/**
 * Legacy-compatible database config powered by Drizzle ORM + Neon PostgreSQL Pool.
 * Prisma has been removed from the project.
 */
export const prisma = null;
export { db, pool };

export default { db, pool, prisma };
