// Tests must never inherit live database or cache connection strings.
process.env.DATABASE_URL = "postgresql://localhost:1/anra_test";
process.env.REDIS_URL = "redis://localhost:1";
process.env.NODE_ENV = "test";
