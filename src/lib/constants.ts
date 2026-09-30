export const CATEGORIES = [
  { name: "Music", slug: "music", color: "#8b5cf6" },
  { name: "Food & Drink", slug: "food-drink", color: "#f97316" },
  { name: "Arts & Culture", slug: "arts-culture", color: "#ec4899" },
  { name: "Sports & Fitness", slug: "sports-fitness", color: "#22c55e" },
  { name: "Family & Kids", slug: "family-kids", color: "#eab308" },
  { name: "Nightlife", slug: "nightlife", color: "#6366f1" },
  { name: "Community", slug: "community", color: "#14b8a6" },
  { name: "Business & Networking", slug: "business-networking", color: "#0ea5e9" },
  { name: "Outdoors", slug: "outdoors", color: "#65a30d" },
  { name: "Comedy", slug: "comedy", color: "#f43f5e" },
  { name: "Theatre", slug: "theatre", color: "#a855f7" },
  { name: "Markets & Fairs", slug: "markets-fairs", color: "#d97706" },
  { name: "Charity & Causes", slug: "charity-causes", color: "#ef4444" },
  { name: "Tech", slug: "tech", color: "#06b6d4" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];
