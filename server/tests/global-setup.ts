import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';

/** Base SQLite dédiée aux tests, recréée de zéro à chaque exécution. */
export default async function setup() {
  const dir = join(__dirname, '..', 'prisma');
  for (const f of ['test.db', 'test.db-journal']) rmSync(join(dir, f), { force: true });
  execSync('npx prisma db push --skip-generate', {
    cwd: join(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
    stdio: 'ignore',
  });
  const { PrismaClient } = await import('@prisma/client');
  const { seed } = await import('../prisma/seed');
  const prisma = new PrismaClient({ datasources: { db: { url: 'file:./test.db' } } });
  // Le catalogue étendu (≈ 1 000 timbres) est validé à part : les scénarios restent sur les 70 timbres édités.
  await seed(prisma, { log: false, withCatalog: false });
  await prisma.$disconnect();
}
