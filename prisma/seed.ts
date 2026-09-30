import { db } from "../src/lib/db";
import { CATEGORIES } from "../src/lib/constants";
import { computeDedupeKey } from "../src/lib/extraction/dedupeKey";

// Deterministic PRNG so re-seeding produces the same demo data.
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

function pickMany<T>(arr: readonly T[], n: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min;
}

const VENUES = [
  { name: "Lake Eola Park", address: "512 E Washington St", city: "Orlando", state: "FL", zip: "32801" },
  { name: "Dr. Phillips Center for the Performing Arts", address: "445 S Magnolia Ave", city: "Orlando", state: "FL", zip: "32801" },
  { name: "Camping World Stadium", address: "1 Citrus Bowl Pl", city: "Orlando", state: "FL", zip: "32805" },
  { name: "Orlando Museum of Art", address: "2416 N Mills Ave", city: "Orlando", state: "FL", zip: "32803" },
  { name: "Wall Street Plaza", address: "25 Wall Street Plaza", city: "Orlando", state: "FL", zip: "32801" },
  { name: "Winter Park Farmers' Market", address: "200 W New England Ave", city: "Winter Park", state: "FL", zip: "32789" },
  { name: "The Plaza Live", address: "425 N Bumby Ave", city: "Orlando", state: "FL", zip: "32803" },
  { name: "Inter&Co Stadium", address: "655 W Church St", city: "Orlando", state: "FL", zip: "32805" },
  { name: "Mennello Museum of American Art", address: "900 E Princeton St", city: "Orlando", state: "FL", zip: "32803" },
  { name: "Harry P. Leu Gardens", address: "1920 N Forest Ave", city: "Orlando", state: "FL", zip: "32803" },
  { name: "The Abbey", address: "100 S Eola Dr", city: "Orlando", state: "FL", zip: "32801" },
  { name: "House of Blues (Disney Springs)", address: "1490 E Buena Vista Dr", city: "Lake Buena Vista", state: "FL", zip: "32830" },
  { name: "Orlando Repertory Theatre", address: "1001 E Princeton St", city: "Orlando", state: "FL", zip: "32803" },
  { name: "Ivanhoe Village", address: "1300 N Orange Ave", city: "Orlando", state: "FL", zip: "32804" },
  { name: "East End Market", address: "3201 Corrine Dr", city: "Orlando", state: "FL", zip: "32803" },
  { name: "Full Sail Live", address: "3300 University Blvd", city: "Winter Park", state: "FL", zip: "32792" },
  { name: "Cady Way Park", address: "2405 Cady Way", city: "Winter Park", state: "FL", zip: "32792" },
  { name: "Dover Shores Community Center", address: "1400 Gaston Foster Rd", city: "Orlando", state: "FL", zip: "32812" },
] as const;

const TITLE_TEMPLATES: Record<string, string[]> = {
  music: ["Live Jazz Night", "Acoustic Sessions", "Indie Rock Showcase", "Sunset Concert Series", "Open Mic Night", "Salsa Night"],
  "food-drink": ["Food Truck Friday", "Craft Beer Tasting", "Farm-to-Table Dinner", "Taco Crawl", "Wine & Cheese Social"],
  "arts-culture": ["Local Artists Exhibit Opening", "Pottery & Wine Workshop", "Gallery Night", "Mural Walking Tour"],
  "sports-fitness": ["Sunrise Yoga in the Park", "5K Fun Run", "Pickleball Meetup", "Group Bike Ride"],
  "family-kids": ["Family Story Time", "Kids' Craft Day", "Petting Zoo Pop-Up", "Family Movie Night"],
  nightlife: ["Rooftop DJ Night", "Trivia Night", "Karaoke Night", "Late Night Comedy & Cocktails"],
  community: ["Neighborhood Cleanup", "Town Hall Meetup", "Volunteer Fair", "Community Potluck"],
  "business-networking": ["Startup Founders Mixer", "Women in Tech Networking", "Small Business Workshop", "Coffee & Connections"],
  outdoors: ["Guided Nature Walk", "Kayak the Lake", "Sunset Picnic", "Park Cleanup & Hike"],
  comedy: ["Stand-Up Comedy Night", "Improv Showcase", "Open Mic Comedy"],
  theatre: ["Community Theatre Matinee", "Staged Reading Night", "Youth Theatre Showcase"],
  "markets-fairs": ["Weekend Farmers Market", "Vintage & Vinyl Market", "Artisan Craft Fair", "Night Market"],
  "charity-causes": ["Charity 5K Walk", "Blood Drive", "Fundraiser Gala", "Toy Drive Kickoff"],
  tech: ["Tech Meetup: AI & Beyond", "Hackathon Kickoff", "Developer Lightning Talks", "Startup Demo Night"],
};

function randomStartDate(now: Date): Date {
  // Weighted toward the next 7 days, tail out to 30 days.
  const withinWeek = rand() < 0.7;
  const dayOffset = withinWeek ? randInt(0, 7) : randInt(8, 30);
  const hour = pick([10, 11, 12, 14, 17, 18, 19, 20]);
  const minute = pick([0, 30]);
  const d = new Date(now);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

const SEED_SOURCE_ID = "seed-sample-source";
const EVENT_COUNT = 60;

async function main() {
  console.log("Seeding target-area setting...");
  await db.setting.upsert({
    where: { id: "target-area" },
    update: {},
    create: { id: "target-area", targetZip: "32801", radiusMiles: 15 },
  });

  console.log("Seeding placeholder source...");
  const source = await db.source.upsert({
    where: { id: SEED_SOURCE_ID },
    update: {},
    create: {
      id: SEED_SOURCE_ID,
      name: "Sample Data",
      url: "https://example.com/sample-events",
      enabled: false, // never picked up by real sync
    },
  });

  console.log("Seeding tags...");
  const tagRecords = await Promise.all(
    CATEGORIES.map((c) =>
      db.tag.upsert({
        where: { slug: c.slug },
        update: { name: c.name },
        create: { name: c.name, slug: c.slug },
      })
    )
  );
  const tagBySlug = new Map(tagRecords.map((t) => [t.slug, t]));

  console.log("Clearing previously seeded events...");
  await db.event.deleteMany({ where: { sourceId: source.id } });

  console.log(`Creating ${EVENT_COUNT} seed events...`);
  const now = new Date();

  for (let i = 0; i < EVENT_COUNT; i++) {
    const venue = pick(VENUES);
    const category = pick(CATEGORIES);
    const title = pick(TITLE_TEMPLATES[category.slug]);
    const startAt = randomStartDate(now);
    const isFree = rand() < 0.4;
    const priceMin = isFree ? null : randInt(5, 120);
    const priceMax = isFree ? null : (priceMin as number) + randInt(0, 30);

    const extraTags = pickMany(
      CATEGORIES.filter((c) => c.slug !== category.slug),
      randInt(0, 2)
    );
    const allTagSlugs = [category.slug, ...extraTags.map((t) => t.slug)];

    const dedupeKey = `${computeDedupeKey({
      title,
      startAt: startAt.toISOString(),
      venueName: venue.name,
    })}-${i}`;

    await db.event.create({
      data: {
        sourceId: source.id,
        dedupeKey,
        title,
        description: `Join us for ${title.toLowerCase()} at ${venue.name}. A great way to spend time in the Orlando area.`,
        startAt,
        venueName: venue.name,
        address: venue.address,
        city: venue.city,
        state: venue.state,
        zip: venue.zip,
        isFree,
        priceMin,
        priceMax,
        imageUrl: `/images/categories/${category.slug}.svg`,
        popularityScore: randInt(0, 100),
        tags: {
          create: allTagSlugs.map((slug) => ({ tagId: tagBySlug.get(slug)!.id })),
        },
      },
    });
  }

  console.log(`Seeded ${EVENT_COUNT} events.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
