import { PGlite } from "@electric-sql/pglite";
import fs from "fs";
import mysql from "mysql2/promise";
import path from "path";
import { Pool, type PoolClient } from "pg";

export type SqlDialect = "postgres" | "mysql";

export interface SqlExecutor {
  dialect: SqlDialect;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<void>;
}

export interface DatabaseConnectionInfo {
  dialect: SqlDialect;
  mode: string;
  externalConnected: boolean;
}

/**
 * Converts PostgreSQL-style positional placeholders ($1, $2, ...) outside single-quoted
 * string literals into MySQL `?` placeholders with correctly ordered parameters.
 */
export function convertPostgresPlaceholdersToMysql(
  sql: string,
  params: unknown[] = [],
): { sql: string; params: unknown[] } {
  const orderedParams: unknown[] = [];
  let result = "";
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        result += "''";
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      result += ch;
      continue;
    }

    if (!inSingleQuote && ch === "$") {
      let j = i + 1;
      while (j < sql.length && sql[j] >= "0" && sql[j] <= "9") {
        j += 1;
      }
      if (j > i + 1) {
        const index = Number(sql.slice(i + 1, j)) - 1;
        orderedParams.push(params[index]);
        result += "?";
        i = j - 1;
        continue;
      }
    }

    result += ch;
  }

  return { sql: result, params: orderedParams };
}

class DatabaseManager {
  private dialect: SqlDialect = "postgres";
  private mode = "PostgreSQL Lokal (PGlite)";
  private externalConnected = false;

  private pgPool: Pool | null = null;
  private mysqlPool: mysql.Pool | null = null;
  private pglite: PGlite | null = null;
  private initPromise: Promise<void> | null = null;

  getInfo(): DatabaseConnectionInfo {
    return {
      dialect: this.dialect,
      mode: this.mode,
      externalConnected: this.externalConnected,
    };
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.connectAndEnsureSchema();
    return this.initPromise;
  }

  private resolveExternalConfig(): {
    type: "postgres" | "mysql" | "local";
    url?: string;
    mysqlConfig?: mysql.PoolOptions;
  } {
    const rawUrl = process.env.DATABASE_URL?.trim();
    if (rawUrl) {
      if (rawUrl.startsWith("mysql://") || rawUrl.startsWith("mysql2://")) {
        return { type: "mysql", url: rawUrl.replace(/^mysql2:\/\//, "mysql://") };
      }
      if (rawUrl.startsWith("postgres://") || rawUrl.startsWith("postgresql://")) {
        return { type: "postgres", url: rawUrl };
      }
    }

    const dbDialect = process.env.DB_DIALECT?.trim().toLowerCase();
    const dbHost = process.env.DB_HOST?.trim();
    const dbName = process.env.DB_NAME?.trim();
    const dbUser = process.env.DB_USER?.trim();
    const dbPassword = process.env.DB_PASSWORD ?? "";
    const dbPort = process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined;

    if (dbHost && dbName && dbUser) {
      if (dbDialect === "mysql" || dbDialect === "mariadb") {
        return {
          type: "mysql",
          mysqlConfig: {
            host: dbHost,
            port: dbPort || 3306,
            user: dbUser,
            password: dbPassword,
            database: dbName,
            waitForConnections: true,
            connectionLimit: 10,
            ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined,
          },
        };
      }
      const encodedUser = encodeURIComponent(dbUser);
      const encodedPass = encodeURIComponent(dbPassword);
      const pgUrl = `postgresql://${encodedUser}:${encodedPass}@${dbHost}:${dbPort || 5432}/${encodeURIComponent(dbName)}`;
      return { type: "postgres", url: pgUrl };
    }

    return { type: "local" };
  }

  private async connectAndEnsureSchema(): Promise<void> {
    const cfg = this.resolveExternalConfig();

    if (cfg.type === "postgres" && cfg.url) {
      try {
        const useSsl =
          process.env.DB_SSL === "true" ||
          cfg.url.includes("sslmode=require") ||
          cfg.url.includes("ssl=true");
        const pool = new Pool({
          connectionString: cfg.url,
          ssl: useSsl ? { rejectUnauthorized: false } : undefined,
          connectionTimeoutMillis: 8000,
          max: 10,
        });
        await pool.query("SELECT 1");
        this.pgPool = pool;
        this.dialect = "postgres";
        this.externalConnected = true;
        this.mode = "PostgreSQL Eksternal";
        await this.ensureSchema();
        console.log("[HomeExa DB] Connected to external PostgreSQL database.");
        return;
      } catch (err) {
        console.warn(
          "[HomeExa DB] External PostgreSQL connection failed, falling back to local PGlite:",
          err instanceof Error ? err.message : err,
        );
      }
    } else if (cfg.type === "mysql") {
      try {
        const pool = cfg.url
          ? mysql.createPool({
              uri: cfg.url,
              waitForConnections: true,
              connectionLimit: 10,
              connectTimeout: 8000,
            })
          : mysql.createPool(cfg.mysqlConfig!);
        await pool.query("SELECT 1");
        this.mysqlPool = pool;
        this.dialect = "mysql";
        this.externalConnected = true;
        this.mode = "MySQL / MariaDB Eksternal";
        await this.ensureSchema();
        console.log("[HomeExa DB] Connected to external MySQL/MariaDB database.");
        return;
      } catch (err) {
        console.warn(
          "[HomeExa DB] External MySQL connection failed, falling back to local PGlite:",
          err instanceof Error ? err.message : err,
        );
      }
    }

    // Fallback: embedded PostgreSQL persisted in .data/pgdata
    const pgDir = path.resolve(process.cwd(), ".data", "pgdata");
    if (!fs.existsSync(pgDir)) {
      fs.mkdirSync(pgDir, { recursive: true });
    }
    try {
      this.pglite = new PGlite(pgDir);
      await this.pglite.waitReady;
    } catch (pgErr) {
      const pidFile = path.join(pgDir, "postmaster.pid");
      if (fs.existsSync(pidFile)) {
        console.warn("[HomeExa DB] Removing stale postmaster.pid and retrying PGlite startup...");
        try {
          fs.unlinkSync(pidFile);
        } catch {
          // ignore unlink error and let retry report root cause if it persists
        }
        this.pglite = new PGlite(pgDir);
        await this.pglite.waitReady;
      } else {
        throw pgErr;
      }
    }
    this.dialect = "postgres";
    this.externalConnected = false;
    this.mode = "PostgreSQL Lokal (.data/pgdata)";
    await this.ensureSchema();
    console.log("[HomeExa DB] Using local persistent PostgreSQL (.data/pgdata).");
  }

  async close(): Promise<void> {
    if (this.pglite) {
      try {
        await this.pglite.close();
      } catch (err) {
        console.warn("[HomeExa DB] Error closing PGlite:", err);
      }
      this.pglite = null;
    }
    if (this.pgPool) {
      try {
        await this.pgPool.end();
      } catch (err) {
        console.warn("[HomeExa DB] Error closing PostgreSQL pool:", err);
      }
      this.pgPool = null;
    }
    if (this.mysqlPool) {
      try {
        await this.mysqlPool.end();
      } catch (err) {
        console.warn("[HomeExa DB] Error closing MySQL pool:", err);
      }
      this.mysqlPool = null;
    }
    this.initPromise = null;
  }

  private async ensureSchema(): Promise<void> {
    const ddl = this.dialect === "mysql" ? MYSQL_SCHEMA_STATEMENTS : POSTGRES_SCHEMA_STATEMENTS;
    for (const statement of ddl) {
      await this.executeInternal(statement);
    }
  }

  private async executeInternal(sql: string, params: unknown[] = []): Promise<void> {
    if (this.dialect === "mysql" && this.mysqlPool) {
      const converted = convertPostgresPlaceholdersToMysql(sql, params);
      await this.mysqlPool.query(converted.sql, converted.params);
      return;
    }
    if (this.pgPool) {
      await this.pgPool.query(sql, params);
      return;
    }
    if (this.pglite) {
      await this.pglite.query(sql, params);
      return;
    }
    throw new Error("Database not initialized");
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    await this.init();
    if (this.dialect === "mysql" && this.mysqlPool) {
      const converted = convertPostgresPlaceholdersToMysql(sql, params);
      const [rows] = await this.mysqlPool.query(converted.sql, converted.params);
      return rows as T[];
    }
    if (this.pgPool) {
      const res = await this.pgPool.query(sql, params);
      return res.rows as T[];
    }
    if (this.pglite) {
      const res = await this.pglite.query<T>(sql, params);
      return res.rows;
    }
    throw new Error("Database not initialized");
  }

  async execute(sql: string, params: unknown[] = []): Promise<void> {
    await this.init();
    await this.executeInternal(sql, params);
  }

  async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    await this.init();

    if (this.dialect === "mysql" && this.mysqlPool) {
      const conn = await this.mysqlPool.getConnection();
      await conn.beginTransaction();
      const tx: SqlExecutor = {
        dialect: "mysql",
        query: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
          const converted = convertPostgresPlaceholdersToMysql(sql, params);
          const [rows] = await conn.query(converted.sql, converted.params);
          return rows as R[];
        },
        execute: async (sql: string, params: unknown[] = []) => {
          const converted = convertPostgresPlaceholdersToMysql(sql, params);
          await conn.query(converted.sql, converted.params);
        },
      };
      try {
        const result = await fn(tx);
        await conn.commit();
        return result;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    if (this.pgPool) {
      const client: PoolClient = await this.pgPool.connect();
      await client.query("BEGIN");
      const tx: SqlExecutor = {
        dialect: "postgres",
        query: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
          const res = await client.query(sql, params);
          return res.rows as R[];
        },
        execute: async (sql: string, params: unknown[] = []) => {
          await client.query(sql, params);
        },
      };
      try {
        const result = await fn(tx);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    }

    if (this.pglite) {
      return this.pglite.transaction(async (pgTx) => {
        const tx: SqlExecutor = {
          dialect: "postgres",
          query: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
            const res = await pgTx.query<R>(sql, params);
            return res.rows;
          },
          execute: async (sql: string, params: unknown[] = []) => {
            await pgTx.query(sql, params);
          },
        };
        return fn(tx);
      });
    }

    throw new Error("Database not initialized");
  }
}

const POSTGRES_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    username VARCHAR(100),
    name VARCHAR(200) NOT NULL,
    email VARCHAR(200) NOT NULL UNIQUE,
    phone VARCHAR(64) NOT NULL,
    address TEXT NOT NULL,
    avatar_url TEXT,
    email_updated_at VARCHAR(64),
    role VARCHAR(32) NOT NULL,
    customer_status VARCHAR(32),
    password_hash TEXT,
    password_salt TEXT,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS admin_credentials (
    id VARCHAR(32) PRIMARY KEY,
    username VARCHAR(100),
    email VARCHAR(200) NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    claimed_at VARCHAR(64) NOT NULL,
    password_updated_via_reset BOOLEAN NOT NULL DEFAULT FALSE
  )`,
  `CREATE TABLE IF NOT EXISTS admin_profiles (
    id VARCHAR(32) PRIMARY KEY,
    username VARCHAR(100),
    name VARCHAR(200) NOT NULL,
    email VARCHAR(200) NOT NULL,
    phone VARCHAR(64) NOT NULL,
    address TEXT NOT NULL,
    avatar_url TEXT,
    email_updated_at VARCHAR(64),
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS password_reset_challenges (
    email VARCHAR(200) PRIMARY KEY,
    target_type VARCHAR(16) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL,
    code_hash TEXT NOT NULL,
    code_salt TEXT NOT NULL,
    expires_at BIGINT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) NOT NULL,
    summary TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
  )`,
  `CREATE TABLE IF NOT EXISTS providers (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    display_name VARCHAR(200) NOT NULL,
    category_id VARCHAR(64) NOT NULL,
    specialty VARCHAR(255) NOT NULL,
    experience_years INTEGER NOT NULL,
    hourly_rate INTEGER NOT NULL,
    service_area VARCHAR(255) NOT NULL,
    bio TEXT NOT NULL,
    avatar_url TEXT NOT NULL,
    rating DOUBLE PRECISION NOT NULL,
    review_count INTEGER NOT NULL,
    available BOOLEAN NOT NULL DEFAULT TRUE,
    verification_status VARCHAR(40) NOT NULL,
    rejection_reason TEXT,
    document_name VARCHAR(255) NOT NULL,
    document_type VARCHAR(120) NOT NULL,
    document_preview TEXT,
    updated_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS services (
    id VARCHAR(64) PRIMARY KEY,
    category_id VARCHAR(64) NOT NULL,
    provider_id VARCHAR(64),
    location VARCHAR(255),
    name VARCHAR(255) NOT NULL,
    price INTEGER NOT NULL,
    unit VARCHAR(64) NOT NULL,
    duration_hours INTEGER NOT NULL,
    rating DOUBLE PRECISION NOT NULL,
    review_count INTEGER NOT NULL,
    description TEXT NOT NULL,
    image TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    add_ons_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(64) PRIMARY KEY,
    customer_id VARCHAR(64) NOT NULL,
    customer_name VARCHAR(200) NOT NULL,
    customer_phone VARCHAR(64) NOT NULL,
    provider_id VARCHAR(64) NOT NULL,
    provider_name VARCHAR(200) NOT NULL,
    service_id VARCHAR(64) NOT NULL,
    service_name VARCHAR(255) NOT NULL,
    category_id VARCHAR(64) NOT NULL,
    booking_date VARCHAR(32) NOT NULL,
    time_period VARCHAR(32) NOT NULL,
    time_slot VARCHAR(32) NOT NULL,
    hours INTEGER NOT NULL,
    address TEXT NOT NULL,
    location_coords_json TEXT,
    notes TEXT NOT NULL,
    selected_add_ons_json TEXT NOT NULL,
    base_subtotal INTEGER NOT NULL,
    add_ons_subtotal INTEGER NOT NULL,
    platform_fee INTEGER NOT NULL,
    total_amount INTEGER NOT NULL,
    payment_method VARCHAR(120) NOT NULL,
    status VARCHAR(48) NOT NULL,
    rejection_reason TEXT,
    completion_proof_url TEXT,
    completion_note TEXT,
    completed_at VARCHAR(64),
    rating_given INTEGER,
    review_comment TEXT,
    review_photo_url TEXT,
    created_at VARCHAR(64) NOT NULL,
    updated_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(24) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS provider_chats (
    id VARCHAR(64) PRIMARY KEY,
    provider_id VARCHAR(64) NOT NULL,
    sender_role VARCHAR(24) NOT NULL,
    sender_user_id VARCHAR(64) NOT NULL,
    sender_name VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS gallery_items (
    id VARCHAR(96) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(120) NOT NULL,
    category_id VARCHAR(64),
    caption TEXT NOT NULL,
    image TEXT NOT NULL,
    provider_name VARCHAR(200),
    service_name VARCHAR(255),
    created_at VARCHAR(64),
    is_work_documentation BOOLEAN NOT NULL DEFAULT FALSE
  )`,
  `CREATE TABLE IF NOT EXISTS media_files (
    id VARCHAR(64) PRIMARY KEY,
    owner_user_id VARCHAR(64) NOT NULL,
    purpose VARCHAR(48) NOT NULL,
    access_scope VARCHAR(24) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL,
    original_bytes INTEGER NOT NULL,
    stored_bytes INTEGER NOT NULL,
    compression VARCHAR(16) NOT NULL,
    content_base64 TEXT NOT NULL,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS activity_logs (
    id VARCHAR(64) PRIMARY KEY,
    actor_user_id VARCHAR(64) NOT NULL,
    actor_role VARCHAR(32) NOT NULL,
    actor_name VARCHAR(200) NOT NULL,
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(48) NOT NULL,
    entity_id VARCHAR(96) NOT NULL,
    summary TEXT NOT NULL,
    metadata_json TEXT,
    created_at VARCHAR(64) NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_provider ON orders(provider_id)`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC)`,
];

const MYSQL_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    username VARCHAR(100),
    name VARCHAR(200) NOT NULL,
    email VARCHAR(200) NOT NULL UNIQUE,
    phone VARCHAR(64) NOT NULL,
    address TEXT NOT NULL,
    avatar_url MEDIUMTEXT,
    email_updated_at VARCHAR(64),
    role VARCHAR(32) NOT NULL,
    customer_status VARCHAR(32),
    password_hash TEXT,
    password_salt TEXT,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS admin_credentials (
    id VARCHAR(32) PRIMARY KEY,
    username VARCHAR(100),
    email VARCHAR(200) NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    claimed_at VARCHAR(64) NOT NULL,
    password_updated_via_reset TINYINT(1) NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS admin_profiles (
    id VARCHAR(32) PRIMARY KEY,
    username VARCHAR(100),
    name VARCHAR(200) NOT NULL,
    email VARCHAR(200) NOT NULL,
    phone VARCHAR(64) NOT NULL,
    address TEXT NOT NULL,
    avatar_url MEDIUMTEXT,
    email_updated_at VARCHAR(64),
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at VARCHAR(64) NOT NULL,
    INDEX idx_sessions_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS password_reset_challenges (
    email VARCHAR(200) PRIMARY KEY,
    target_type VARCHAR(16) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    role VARCHAR(32) NOT NULL,
    code_hash TEXT NOT NULL,
    code_salt TEXT NOT NULL,
    expires_at BIGINT NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) NOT NULL,
    summary TEXT NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS providers (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    display_name VARCHAR(200) NOT NULL,
    category_id VARCHAR(64) NOT NULL,
    specialty VARCHAR(255) NOT NULL,
    experience_years INT NOT NULL,
    hourly_rate INT NOT NULL,
    service_area VARCHAR(255) NOT NULL,
    bio TEXT NOT NULL,
    avatar_url MEDIUMTEXT NOT NULL,
    rating DOUBLE NOT NULL,
    review_count INT NOT NULL,
    available TINYINT(1) NOT NULL DEFAULT 1,
    verification_status VARCHAR(40) NOT NULL,
    rejection_reason TEXT,
    document_name VARCHAR(255) NOT NULL,
    document_type VARCHAR(120) NOT NULL,
    document_preview MEDIUMTEXT,
    updated_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS services (
    id VARCHAR(64) PRIMARY KEY,
    category_id VARCHAR(64) NOT NULL,
    provider_id VARCHAR(64),
    location VARCHAR(255),
    name VARCHAR(255) NOT NULL,
    price INT NOT NULL,
    unit VARCHAR(64) NOT NULL,
    duration_hours INT NOT NULL,
    rating DOUBLE NOT NULL,
    review_count INT NOT NULL,
    description TEXT NOT NULL,
    image MEDIUMTEXT NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    add_ons_json MEDIUMTEXT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(64) PRIMARY KEY,
    customer_id VARCHAR(64) NOT NULL,
    customer_name VARCHAR(200) NOT NULL,
    customer_phone VARCHAR(64) NOT NULL,
    provider_id VARCHAR(64) NOT NULL,
    provider_name VARCHAR(200) NOT NULL,
    service_id VARCHAR(64) NOT NULL,
    service_name VARCHAR(255) NOT NULL,
    category_id VARCHAR(64) NOT NULL,
    booking_date VARCHAR(32) NOT NULL,
    time_period VARCHAR(32) NOT NULL,
    time_slot VARCHAR(32) NOT NULL,
    hours INT NOT NULL,
    address TEXT NOT NULL,
    location_coords_json TEXT,
    notes TEXT NOT NULL,
    selected_add_ons_json MEDIUMTEXT NOT NULL,
    base_subtotal INT NOT NULL,
    add_ons_subtotal INT NOT NULL,
    platform_fee INT NOT NULL,
    total_amount INT NOT NULL,
    payment_method VARCHAR(120) NOT NULL,
    status VARCHAR(48) NOT NULL,
    rejection_reason TEXT,
    completion_proof_url MEDIUMTEXT,
    completion_note TEXT,
    completed_at VARCHAR(64),
    rating_given INT,
    review_comment TEXT,
    review_photo_url MEDIUMTEXT,
    created_at VARCHAR(64) NOT NULL,
    updated_at VARCHAR(64) NOT NULL,
    INDEX idx_orders_customer (customer_id),
    INDEX idx_orders_provider (provider_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(24) NOT NULL,
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    created_at VARCHAR(64) NOT NULL,
    INDEX idx_notifications_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS provider_chats (
    id VARCHAR(64) PRIMARY KEY,
    provider_id VARCHAR(64) NOT NULL,
    sender_role VARCHAR(24) NOT NULL,
    sender_user_id VARCHAR(64) NOT NULL,
    sender_name VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS gallery_items (
    id VARCHAR(96) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(120) NOT NULL,
    category_id VARCHAR(64),
    caption TEXT NOT NULL,
    image MEDIUMTEXT NOT NULL,
    provider_name VARCHAR(200),
    service_name VARCHAR(255),
    created_at VARCHAR(64),
    is_work_documentation TINYINT(1) NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS media_files (
    id VARCHAR(64) PRIMARY KEY,
    owner_user_id VARCHAR(64) NOT NULL,
    purpose VARCHAR(48) NOT NULL,
    access_scope VARCHAR(24) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL,
    original_bytes INT NOT NULL,
    stored_bytes INT NOT NULL,
    compression VARCHAR(16) NOT NULL,
    content_base64 LONGTEXT NOT NULL,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS activity_logs (
    id VARCHAR(64) PRIMARY KEY,
    actor_user_id VARCHAR(64) NOT NULL,
    actor_role VARCHAR(32) NOT NULL,
    actor_name VARCHAR(200) NOT NULL,
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(48) NOT NULL,
    entity_id VARCHAR(96) NOT NULL,
    summary TEXT NOT NULL,
    metadata_json MEDIUMTEXT,
    created_at VARCHAR(64) NOT NULL,
    INDEX idx_activity_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

export const db = new DatabaseManager();
