import { db } from './index';

export type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Runs a callback inside a PostgreSQL ACID transaction via Drizzle.
 * Guarantees atomic serial/sequence generation, admissions, and payments
 * when multiple users submit requests concurrently.
 */
export async function withTransaction<T>(
  callback: (tx: DbTransaction) => Promise<T>
): Promise<T> {
  return db.transaction(async (tx) => {
    return callback(tx);
  });
}
