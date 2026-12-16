// Adds the public reference data of Vinh University: teacher education majors and schools in Nghệ An.
// Rows whose code exists already are left as they are, so it never overwrites what the office has edited.
// The sources are listed in docs/11-vinh-university-data.md.
import { readFile } from 'node:fs/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { loadEnv } from '../src/env.ts';
import { PrismaClient } from '../src/generated/prisma/client.ts';

interface Data {
  majors: { code: string; name: string }[];
  hostSchools: { code: string; name: string; address: string }[];
}

loadEnv();
const { majors, hostSchools } = JSON.parse(await readFile(new URL('./data/vinh-university.json', import.meta.url), 'utf8')) as Data;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const addedMajors = await db.major.createMany({ data: majors, skipDuplicates: true });
const addedSchools = await db.hostSchool.createMany({ data: hostSchools, skipDuplicates: true });
console.log(`Added ${addedMajors.count} of ${majors.length} majors and ${addedSchools.count} of ${hostSchools.length} schools.`);
await db.$disconnect();
