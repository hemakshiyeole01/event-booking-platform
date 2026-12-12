import 'dotenv/config';
import { Event as EventRow, PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Demo login for local development only (never created in production)
const DEMO_USER = { name: 'Demo User', email: 'demo@arthaus.in', password: 'Demo@12345' };

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Wall-clock time in India (IST = UTC+05:30), N days from today.
// Dates are relative to "now", so upcoming events stay upcoming whenever you re-seed.
function at(daysFromNow: number, hourIST: number, minute = 0): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromNow);
  date.setUTCHours(hourIST - 5, minute - 30, 0, 0);
  return date;
}

interface SeedEvent {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: 'concert' | 'theatre' | 'conference' | 'sports' | 'exhibition';
  dateTime: Date;
  priceRupees: number; // converted to paise below
  totalSeats: number;
  // Already accounts for the demo user's bookings further down
  availableSeats: number;
}

const EVENTS: SeedEvent[] = [
  // ---------- Upcoming, healthy availability ----------
  {
    eventCode: 'MUS-NCPA-001',
    name: 'Symphony Under the Stars',
    description: 'An evening of orchestral classics and film themes performed live by a 60-piece orchestra.',
    venue: 'NCPA, Nariman Point, Mumbai',
    category: 'concert',
    dateTime: at(12, 19, 30),
    priceRupees: 1500,
    totalSeats: 1000,
    availableSeats: 640,
  },
  {
    eventCode: 'MUS-BLR-002',
    name: 'Namma Beats: Indie Rock Night',
    description: 'Six indie bands from across South India on one open-air stage, with food stalls and a craft beer garden.',
    venue: 'Palace Grounds, Bengaluru',
    category: 'concert',
    dateTime: at(21, 18, 0),
    priceRupees: 2500,
    totalSeats: 8000,
    availableSeats: 5230,
  },
  {
    eventCode: 'MUS-DEL-003',
    name: 'Sufi Nights: Qawwali Evening',
    description: 'A soulful night of qawwali and Sufi kalam by an ensemble from Hyderabad and Delhi.',
    venue: 'Kamani Auditorium, New Delhi',
    category: 'concert',
    dateTime: at(18, 20, 0),
    priceRupees: 800,
    totalSeats: 600,
    availableSeats: 410,
  },
  {
    eventCode: 'THE-MUM-001',
    name: 'Hamlet: A Mumbai Reimagining',
    description: "Shakespeare's tragedy reset in a Mumbai business family, performed in English and Hinglish.",
    venue: 'Prithvi Theatre, Juhu, Mumbai',
    category: 'theatre',
    dateTime: at(9, 19, 0),
    priceRupees: 600,
    totalSeats: 200,
    availableSeats: 120,
  },
  {
    eventCode: 'CON-MUM-001',
    name: 'India AI & Cloud Summit 2027',
    description: 'Two tracks of talks and demos on applied AI, cloud platforms and developer tooling, with hiring booths.',
    venue: 'Jio World Convention Centre, BKC, Mumbai',
    category: 'conference',
    dateTime: at(35, 9, 30),
    priceRupees: 4999,
    totalSeats: 1200,
    availableSeats: 780,
  },
  {
    eventCode: 'CON-BLR-002',
    name: 'DevOps Hands-on Workshop',
    description: 'A full-day small-group workshop on CI/CD pipelines, containers and monitoring. Bring your laptop.',
    venue: 'Bangalore International Centre, Domlur, Bengaluru',
    category: 'conference',
    dateTime: at(14, 10, 0),
    priceRupees: 1500,
    totalSeats: 40,
    availableSeats: 22,
  },
  {
    eventCode: 'SPO-KOL-001',
    name: 'City Derby: Kolkata Strikers vs Bengaluru United',
    description: 'The season-defining football derby, with live drums, floodlights and a packed home end.',
    venue: 'Salt Lake Stadium, Kolkata',
    category: 'sports',
    dateTime: at(27, 19, 30),
    priceRupees: 500,
    totalSeats: 35000,
    availableSeats: 18420,
  },
  {
    eventCode: 'SPO-HYD-002',
    name: 'Street Basketball Finals',
    description: 'The final of the 3x3 street basketball circuit, with a dunk contest at half-time.',
    venue: 'Gachibowli Indoor Stadium, Hyderabad',
    category: 'sports',
    dateTime: at(16, 17, 0),
    priceRupees: 300,
    totalSeats: 4000,
    availableSeats: 1960,
  },
  {
    eventCode: 'EXH-DEL-001',
    name: 'Threads & Textures: Contemporary Indian Art',
    description: 'Forty contemporary artists reinterpret handloom, embroidery and dyeing traditions across painting and installation.',
    venue: 'National Gallery of Modern Art, New Delhi',
    category: 'exhibition',
    dateTime: at(5, 10, 0),
    priceRupees: 150,
    totalSeats: 1500,
    availableSeats: 1330,
  },
  {
    eventCode: 'EXH-JAI-002',
    name: 'Jaipur Folk Art & Craft Fair',
    description: 'Free entry fair with Rajasthani miniature painters, block printers and puppeteers working live.',
    venue: 'Jawahar Kala Kendra, Jaipur',
    category: 'exhibition',
    dateTime: at(30, 11, 0),
    priceRupees: 0,
    totalSeats: 3000,
    availableSeats: 2745,
  },

  // ---------- Upcoming, almost sold out ----------
  {
    eventCode: 'THE-KOL-002',
    name: 'The Home and the World (Stage Adaptation)',
    description: "A new Bengali-English stage adaptation of Tagore's novel about love, nation and loyalty.",
    venue: 'Academy of Fine Arts, Kolkata',
    category: 'theatre',
    dateTime: at(7, 18, 30),
    priceRupees: 400,
    totalSeats: 150,
    availableSeats: 4,
  },
  {
    eventCode: 'MUS-GOA-004',
    name: 'Sunset Jazz at the Fort',
    description: 'An intimate sunset jazz quartet session on the ramparts, limited to 400 guests.',
    venue: 'Fort Aguada, Goa',
    category: 'concert',
    dateTime: at(11, 18, 30),
    priceRupees: 3500,
    totalSeats: 400,
    availableSeats: 2,
  },

  // ---------- Upcoming, sold out ----------
  {
    eventCode: 'MUS-MUM-005',
    name: 'Midnight Ragas: Sitar & Tabla',
    description: 'A late-night classical jugalbandi that sold out within a day of release.',
    venue: 'Shanmukhananda Hall, Mumbai',
    category: 'concert',
    dateTime: at(8, 21, 0),
    priceRupees: 1200,
    totalSeats: 3000,
    availableSeats: 0,
  },
  {
    eventCode: 'SPO-CHE-003',
    name: 'Chennai Open: Doubles Final',
    description: 'The doubles final of the Chennai Open tennis tournament. Every seat is taken.',
    venue: 'SDAT Tennis Stadium, Nungambakkam, Chennai',
    category: 'sports',
    dateTime: at(19, 16, 0),
    priceRupees: 2000,
    totalSeats: 5000,
    availableSeats: 0,
  },

  // ---------- Past events (for history and "cannot book" behaviour) ----------
  {
    eventCode: 'PST-MUM-001',
    name: 'Monsoon Jazz Evening',
    description: 'A rain-season jazz night with three local trios.',
    venue: "St. Andrew's Auditorium, Bandra, Mumbai",
    category: 'concert',
    dateTime: at(-45, 20, 0),
    priceRupees: 900,
    totalSeats: 300,
    availableSeats: 12,
  },
  {
    eventCode: 'PST-BLR-002',
    name: 'Open-Air Theatre Festival',
    description: 'A weekend of one-act plays by emerging directors from Bengaluru.',
    venue: 'Ranga Shankara, Bengaluru',
    category: 'theatre',
    dateTime: at(-20, 19, 30),
    priceRupees: 500,
    totalSeats: 220,
    availableSeats: 35,
  },
  {
    eventCode: 'PST-DEL-003',
    name: 'Delhi Tech Leaders Conclave',
    description: 'A one-day conclave for engineering leaders on scaling teams and platforms.',
    venue: 'Bharat Mandapam, New Delhi',
    category: 'conference',
    dateTime: at(-90, 10, 0),
    priceRupees: 2999,
    totalSeats: 800,
    availableSeats: 140,
  },
  {
    // Started 3 hours ago: tests "already started" (cannot book, cannot cancel)
    eventCode: 'PST-BLR-004',
    name: 'Sunday Cubbon Run',
    description: 'A 10K community run through Cubbon Park, with a breakfast after the finish.',
    venue: 'Cubbon Park, Bengaluru',
    category: 'sports',
    dateTime: new Date(Date.now() - 3 * HOUR_MS),
    priceRupees: 800,
    totalSeats: 2000,
    availableSeats: 150,
  },
];

// Bookings for the demo user: upcoming, cancelled and past, so My Bookings has content
const DEMO_BOOKINGS = [
  { eventCode: 'MUS-NCPA-001', tickets: 2, status: 'CONFIRMED', bookedDaysAgo: 3 },
  { eventCode: 'THE-MUM-001', tickets: 4, status: 'CONFIRMED', bookedDaysAgo: 2 },
  { eventCode: 'CON-MUM-001', tickets: 1, status: 'CONFIRMED', bookedDaysAgo: 1 },
  { eventCode: 'MUS-BLR-002', tickets: 3, status: 'CANCELLED', bookedDaysAgo: 6 },
  { eventCode: 'PST-MUM-001', tickets: 2, status: 'CONFIRMED', bookedDaysAgo: 50 },
  { eventCode: 'PST-DEL-003', tickets: 1, status: 'CONFIRMED', bookedDaysAgo: 95 },
] as const;

// The admin comes from .env so no password is ever written in code
async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 8) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in .env before seeding');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    create: { name: 'ArtHaus Admin', email, passwordHash, role: 'ADMIN' },
    update: { passwordHash, role: 'ADMIN' },
  });
  console.log(`Admin account ready: ${email}`);
}

async function seedDemoData() {
  const codes = EVENTS.map((event) => event.eventCode);
  if (new Set(codes).size !== codes.length) {
    throw new Error('Seed data contains duplicate event codes');
  }

  // Upsert by event code: re-running refreshes the dates and seats instead of duplicating
  const saved = new Map<string, EventRow>();
  for (const { priceRupees, ...event } of EVENTS) {
    const data = {
      ...event,
      ticketPriceMinor: Math.round(priceRupees * 100),
      currencyCode: 'INR',
      isDeleted: false,
    };
    saved.set(
      event.eventCode,
      await prisma.event.upsert({
        where: { eventCode: event.eventCode },
        create: data,
        update: data,
      }),
    );
  }

  const demoUser = await prisma.user.upsert({
    where: { email: DEMO_USER.email },
    create: {
      name: DEMO_USER.name,
      email: DEMO_USER.email,
      passwordHash: await bcrypt.hash(DEMO_USER.password, 10),
    },
    update: {},
  });

  // Rebuild the demo user's bookings from scratch so re-seeding stays consistent
  await prisma.booking.deleteMany({ where: { userId: demoUser.id } });
  for (const booking of DEMO_BOOKINGS) {
    const event = saved.get(booking.eventCode)!;
    const bookedAt = new Date(Date.now() - booking.bookedDaysAgo * DAY_MS);
    await prisma.booking.create({
      data: {
        userId: demoUser.id,
        eventId: event.id,
        tickets: booking.tickets,
        ticketPriceAtBookingMinor: event.ticketPriceMinor,
        totalPriceMinor: event.ticketPriceMinor * booking.tickets,
        currencyCode: event.currencyCode,
        status: booking.status,
        bookedAt,
        cancelledAt: booking.status === 'CANCELLED' ? new Date(bookedAt.getTime() + HOUR_MS) : null,
      },
    });
  }

  console.log(`Demo data ready: ${EVENTS.length} events, ${DEMO_BOOKINGS.length} bookings`);
  console.log(`Demo login: ${DEMO_USER.email} / ${DEMO_USER.password}`);
}

async function main() {
  await seedAdmin();

  // Production gets the admin account only, never demo data
  if (process.env.NODE_ENV === 'production') {
    console.log('NODE_ENV=production: demo events, demo user and demo bookings were NOT created');
    return;
  }
  await seedDemoData();
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());