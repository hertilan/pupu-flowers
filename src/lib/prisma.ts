import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });
}

function isClientCurrent(client: PrismaClient) {
  // After schema changes, a cached global client can miss new delegates.
  const c = client as {
    business?: unknown;
    permission?: unknown;
    customerBranch?: unknown;
  };
  return (
    typeof c.business !== 'undefined' &&
    typeof c.permission !== 'undefined' &&
    typeof c.customerBranch !== 'undefined'
  );
}

export const prisma: PrismaClient = (() => {
  const cached = globalForPrisma.prisma;
  if (cached && isClientCurrent(cached)) return cached;

  if (cached) {
    void cached.$disconnect().catch(() => undefined);
  }

  const client = createPrismaClient();
  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = client;
  }
  return client;
})();
