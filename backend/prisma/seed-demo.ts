import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

export interface DemoEventSeed {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  daysFromNow: number;
  pricePaise: number;
  seatsAvailable: number;
}

const DEMO_EVENTS: DemoEventSeed[] = [
  {
    eventCode: 'DEMO-CONF-01',
    name: 'Full-Stack Engineering Summit',
    venue: 'Bengaluru International Convention Centre',
    category: 'conference',
    daysFromNow: 15,
    pricePaise: 249900,
    seatsAvailable: 120,
  },
  {
    eventCode: 'DEMO-CONC-02',
    name: 'Indie Acoustic Evening',
    venue: 'Mumbai Amphitheatre',
    category: 'concert',
    daysFromNow: 25,
    pricePaise: 120000,
    seatsAvailable: 45,
  },
  {
    eventCode: 'DEMO-THTR-03',
    name: 'The Glass Orchestra',
    venue: 'NCPA Tata Theatre, Mumbai',
    category: 'theatre',
    daysFromNow: 35,
    pricePaise: 175000,
    seatsAvailable: 0,
  },
  {
    eventCode: 'DEMO-SPRT-04',
    name: 'City Marathon & 10K Run',
    venue: 'Cubbon Park, Bengaluru',
    category: 'sports',
    daysFromNow: 45,
    pricePaise: 85000,
    seatsAvailable: 300,
  },
  {
    eventCode: 'DEMO-CONF-05',
    name: 'Systems Design Workshop',
    venue: 'Hyderabad Tech Hub',
    category: 'conference',
    daysFromNow: 60,
    pricePaise: 150000,
    seatsAvailable: 25,
  },
];

export async function seedDemoEvents(
  prisma: PrismaClient,
  now: Date = new Date(),
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const item of DEMO_EVENTS) {
    const existing = await prisma.event.findUnique({
      where: { eventCode: item.eventCode },
    });

    if (existing) {
      skipped += 1;
      continue;
    }

    const startsAt = new Date(now.getTime() + item.daysFromNow * 24 * 60 * 60 * 1000);
    await prisma.event.create({
      data: {
        eventCode: item.eventCode,
        name: item.name,
        venue: item.venue,
        category: item.category,
        startsAt,
        pricePaise: item.pricePaise,
        seatsAvailable: item.seatsAvailable,
      },
    });
    created += 1;
  }

  return { created, skipped };
}

/* istanbul ignore next */
async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const result = await seedDemoEvents(prisma);
    console.log(`Demo seed complete: ${result.created} created, ${result.skipped} skipped`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err: unknown) => {
    console.error('Demo seed failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
