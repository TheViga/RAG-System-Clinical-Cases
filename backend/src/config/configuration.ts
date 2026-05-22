export default () => ({
  app: {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: parseInt(process.env.PORT ?? '3000', 10),
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3001',
  },
  db: {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    user: process.env.POSTGRES_USER ?? 'postgres',
    password: process.env.POSTGRES_PASSWORD ?? 'postgres',
    name: process.env.POSTGRES_DB ?? 'clinical_docs',
  },
  minio: {
    endpoint: process.env.MINIO_ENDPOINT ?? 'localhost',
    port: parseInt(process.env.MINIO_PORT ?? '9000', 10),
    useSSL: process.env.MINIO_USE_SSL === 'true',
    accessKey: process.env.MINIO_ACCESS_KEY ?? 'minioadmin',
    secretKey: process.env.MINIO_SECRET_KEY ?? 'minioadmin',
    bucket: process.env.MINIO_BUCKET ?? 'clinical-documents',
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },
  qwen: {
    baseUrl: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
    genModel: process.env.QWEN_GEN_MODEL ?? 'qwen3:8b',
    embedModel: process.env.QWEN_EMBED_MODEL ?? 'qwen3-embedding:0.6b',
    embedDim: parseInt(process.env.QWEN_EMBED_DIM ?? '1024', 10),
  },
  auth: {
    jwtSecret: process.env.JWT_SECRET ?? 'dev-secret-change-me',
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret-change-me',
    accessExpires: process.env.JWT_ACCESS_EXPIRES ?? '7d',
    refreshExpires: process.env.JWT_REFRESH_EXPIRES ?? '30d',
    saltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS ?? '12', 10),
  },
  limits: {
    demoMaxQueries: parseInt(process.env.DEMO_MAX_QUERIES ?? '50', 10),
  },
});
