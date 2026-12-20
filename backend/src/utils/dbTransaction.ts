import mongoose, { ClientSession } from 'mongoose';

async function supportsReplicaSetTransactions(): Promise<boolean> {
  try {
    const client = mongoose.connection.getClient() as unknown as {
      topology?: { description?: { type?: string } };
    };
    const topoType = client?.topology?.description?.type;
    return topoType === 'ReplicaSetWithPrimary' || topoType === 'Sharded';
  } catch {
    return false;
  }
}

/**
 * Executes work inside an ACID MongoDB transaction when connected to a replica set
 * (e.g. MongoDB Atlas), and cleanly runs without a transaction on standalone
 * servers while preserving atomic single-document conditional operations.
 */
export async function withDatabaseTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>
): Promise<T> {
  const canTransact = await supportsReplicaSetTransactions();
  if (!canTransact) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
