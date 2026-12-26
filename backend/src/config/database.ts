import mongoose from 'mongoose';
import { env } from './env';

let memoryServerInstance: { stop: () => Promise<boolean>; getUri: () => string } | null = null;

export async function connectDatabase(): Promise<{ mode: 'mongodb' | 'memory'; uri: string }> {
  mongoose.set('strictQuery', true);

  if (env.mongodbUri && !env.useMemoryDb) {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
    });
    return { mode: 'mongodb', uri: 'configured-mongodb-uri' };
  }

  if (env.useMemoryDb || !env.isProd) {
    // Dynamic import so mongodb-memory-server is never required in production builds
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    memoryServerInstance = mongod;
    const uri = mongod.getUri('safeher');
    await mongoose.connect(uri);
    console.warn(
      '[DB] Running with in-memory MongoDB for local development/testing. Data resets on restart. Set MONGODB_URI in .env for persistent MongoDB Atlas storage.'
    );
    return { mode: 'memory', uri };
  }

  throw new Error('No database configured. Provide MONGODB_URI in .env.');
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
}
