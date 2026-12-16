import dns from 'dns';
import { Collection, Db, MongoClient } from 'mongodb';

const globalForMongo = globalThis as unknown as {
  mongoClient?: MongoClient;
  mongoPromise?: Promise<MongoClient>;
  indexesEnsured?: boolean;
};

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not configured');
  }
  return uri;
}

export async function getDb(): Promise<Db> {
  if (!globalForMongo.mongoPromise) {
    const uri = getMongoUri();
    if (uri.startsWith('mongodb+srv://')) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
      } catch {
        // Ignore if environment disallows overriding DNS servers
      }
    }
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    globalForMongo.mongoClient = client;
    globalForMongo.mongoPromise = client.connect().catch((err) => {
      globalForMongo.mongoPromise = undefined;
      globalForMongo.mongoClient = undefined;
      throw err;
    });
  }

  const client = await globalForMongo.mongoPromise;
  const dbName = process.env.MONGODB_DB_NAME || 'socialpilot';
  const db = client.db(dbName);

  if (!globalForMongo.indexesEnsured) {
    globalForMongo.indexesEnsured = true;
    await ensureIndexes(db).catch(() => {
      globalForMongo.indexesEnsured = false;
    });
  }

  return db;
}

async function ensureIndexes(db: Db) {
  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('users').createIndex({ id: 1 }, { unique: true }),
    db.collection('profiles').createIndex({ id: 1 }, { unique: true }),
    db.collection('businesses').createIndex({ id: 1 }, { unique: true }),
    db.collection('businesses').createIndex({ user_id: 1 }),
    db.collection('social_accounts').createIndex({ id: 1 }, { unique: true }),
    db
      .collection('social_accounts')
      .createIndex({ user_id: 1, platform: 1, account_id: 1 }, { unique: true }),
    db.collection('research_topics').createIndex({ id: 1 }, { unique: true }),
    db.collection('research_topics').createIndex({ business_id: 1, created_at: -1 }),
    db.collection('research_sources').createIndex({ topic_id: 1 }),
    db.collection('content_plans').createIndex({ id: 1 }, { unique: true }),
    db.collection('content_plans').createIndex({ user_id: 1 }),
    db.collection('content_posts').createIndex({ id: 1 }, { unique: true }),
    db.collection('content_posts').createIndex({ user_id: 1, status: 1 }),
    db.collection('media_assets').createIndex({ id: 1 }, { unique: true }),
    db.collection('media_assets').createIndex({ post_id: 1 }),
    db.collection('posting_schedules').createIndex({ id: 1 }, { unique: true }),
    db.collection('posting_schedules').createIndex({ scheduled_at: 1, status: 1 }),
    db.collection('publishing_jobs').createIndex({ id: 1 }, { unique: true }),
    db.collection('publishing_jobs').createIndex({ idempotency_key: 1 }, { unique: true }),
    db.collection('publishing_logs').createIndex({ job_id: 1 }),
    db.collection('post_analytics').createIndex({ post_id: 1, recorded_at: -1 }),
    db.collection('subscriptions').createIndex({ user_id: 1 }, { unique: true }),
    db.collection('usage_logs').createIndex({ user_id: 1, created_at: -1 }),
    db.collection('competitor_analyses').createIndex({ business_id: 1, created_at: -1 }),
    db.collection('notification_settings').createIndex({ user_id: 1 }, { unique: true }),
    db.collection('autopilot_configs').createIndex({ user_id: 1 }, { unique: true }),
    db.collection('autopilot_configs').createIndex({ enabled: 1 }),
  ]);
}

export async function getCollection<T extends object = Record<string, unknown>>(
  name: string
): Promise<Collection<T>> {
  const db = await getDb();
  return db.collection<T>(name);
}

/**
 * Atomic idempotent job claim in MongoDB (prevents duplicate publishing on retries).
 */
export async function claimPublishingJob(
  scheduleId: string,
  idempotencyKey: string
): Promise<{
  job_id: string;
  claimed: boolean;
  current_status: string;
  attempt_count: number;
}> {
  const jobs = await getCollection<{
    id: string;
    schedule_id: string;
    idempotency_key: string;
    attempt_count: number;
    status: string;
    last_error: string | null;
    created_at: string;
  }>('publishing_jobs');

  const existing = await jobs.findOne({ idempotency_key: idempotencyKey });
  if (!existing) {
    const newId = crypto.randomUUID();
    try {
      await jobs.insertOne({
        id: newId,
        schedule_id: scheduleId,
        idempotency_key: idempotencyKey,
        attempt_count: 1,
        status: 'processing',
        last_error: null,
        created_at: new Date().toISOString(),
      });
      return {
        job_id: newId,
        claimed: true,
        current_status: 'processing',
        attempt_count: 1,
      };
    } catch {
      // Concurrent insert hit unique key; fall through to atomic update check
    }
  }

  const updated = await jobs.findOneAndUpdate(
    {
      idempotency_key: idempotencyKey,
      status: { $nin: ['completed', 'processing'] },
    },
    {
      $set: { status: 'processing' },
      $inc: { attempt_count: 1 },
    },
    { returnDocument: 'after' }
  );

  if (updated) {
    return {
      job_id: updated.id,
      claimed: true,
      current_status: updated.status,
      attempt_count: updated.attempt_count,
    };
  }

  const current = await jobs.findOne({ idempotency_key: idempotencyKey });
  return {
    job_id: current?.id || '',
    claimed: false,
    current_status: current?.status || 'processing',
    attempt_count: current?.attempt_count || 1,
  };
}
