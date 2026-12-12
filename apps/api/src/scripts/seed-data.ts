// Demo catalog data, generated from the web app's mock data (apps/web/src/data).
// Rating, review and job counts are display values for the demo only; there are no matching review or booking rows.

export const seedData = {
  "categories": [
    {
      "name": "Cleaning",
      "slug": "cleaning",
      "description": "Deep house cleaning, sanitization & move-out services",
      "iconName": "Sparkles"
    },
    {
      "name": "Plumbing",
      "slug": "plumbing",
      "description": "Leak detection, pipe repairs, drainage & fixtures",
      "iconName": "Wrench"
    },
    {
      "name": "Electrical",
      "slug": "electrical",
      "description": "Lighting, circuit repairs, installations & EV chargers",
      "iconName": "Zap"
    },
    {
      "name": "Painting",
      "slug": "painting",
      "description": "Interior & exterior residential wall finishing",
      "iconName": "Paintbrush"
    },
    {
      "name": "Appliance Repair",
      "slug": "appliance-repair",
      "description": "Washers, refrigerators, dryers & ovens serviced",
      "iconName": "Tv"
    },
    {
      "name": "Moving",
      "slug": "moving",
      "description": "Local moves, heavy lifting, packing & furniture transport",
      "iconName": "Truck"
    }
  ],
  "providers": [
    {
      "key": "prov-1",
      "name": "Clara Vance",
      "email": "clara.vance@servo.demo",
      "profession": "Residential & Deep Cleaning Specialist",
      "bio": "Over 8 years running sanitization teams across Metro City. Known for meticulous checklists, non-toxic botanicals, and punctuality.",
      "location": "Central District",
      "avatarUrl": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=600&q=80",
      "isVerified": true,
      "rating": 4.96,
      "reviewsCount": 342,
      "completedJobs": 410
    },
    {
      "key": "prov-2",
      "name": "Mateo Silva",
      "email": "mateo.silva@servo.demo",
      "profession": "Licensed Master Plumber",
      "bio": "Commercial and residential plumbing technician with emergency response certification. Specializes in leak isolation and tankless water heaters.",
      "location": "Northside & Downtown",
      "avatarUrl": "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=600&q=80",
      "isVerified": true,
      "rating": 4.92,
      "reviewsCount": 215,
      "completedJobs": 280
    },
    {
      "key": "prov-3",
      "name": "David Sterling",
      "email": "david.sterling@servo.demo",
      "profession": "Certified Electrical Contractor",
      "bio": "12 years experience handling high-voltage panels, home EV charging stations, and smart home lighting installations with guaranteed code compliance.",
      "location": "Metro West",
      "avatarUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80",
      "isVerified": true,
      "rating": 4.98,
      "reviewsCount": 298,
      "completedJobs": 365
    },
    {
      "key": "prov-4",
      "name": "Hannah Kim",
      "email": "hannah.kim@servo.demo",
      "profession": "Interior Architectural Painter",
      "bio": "Specializing in modern color consultations, dustless drywall prep, cabinet refinishing, and crisp geometric accent walls.",
      "location": "East Hills",
      "avatarUrl": "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=600&q=80",
      "isVerified": true,
      "rating": 4.89,
      "reviewsCount": 128,
      "completedJobs": 172
    },
    {
      "key": "prov-5",
      "name": "Robert Kovacs",
      "email": "robert.kovacs@servo.demo",
      "profession": "Senior Appliance Technician",
      "bio": "Factory-trained on Bosch, LG, Samsung, Whirlpool, and Sub-Zero appliances. Carries genuine OEM replacement components on truck.",
      "location": "South River",
      "avatarUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80",
      "isVerified": true,
      "rating": 4.84,
      "reviewsCount": 162,
      "completedJobs": 230
    },
    {
      "key": "prov-6",
      "name": "Maya Patel",
      "email": "maya.patel@servo.demo",
      "profession": "Logistics Lead & Moving Specialist",
      "bio": "Provides transparent, stress-free moving coordination with clean padded trucks, floor runners, and white-glove assembly services.",
      "location": "Metro Area Wide",
      "avatarUrl": "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=600&q=80",
      "isVerified": true,
      "rating": 4.91,
      "reviewsCount": 194,
      "completedJobs": 310
    }
  ],
  "services": [
    {
      "providerKey": "prov-1",
      "categorySlug": "cleaning",
      "name": "Deep Home Cleaning & Sanitization",
      "description": "Thorough top-to-bottom scrub down of kitchens, bathrooms, floors, and baseboards using hospital-grade eco products.",
      "price": 139,
      "durationEstimate": "3 - 4 hours",
      "imageUrl": "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80",
      "rating": 4.95,
      "reviewsCount": 320
    },
    {
      "providerKey": "prov-2",
      "categorySlug": "plumbing",
      "name": "Emergency Plumbing & Drain Clearing",
      "description": "Fast-dispatch diagnosis for active burst pipes, clogged sewer mains, high-pressure snaking, and fixture leaks.",
      "price": 95,
      "durationEstimate": "1 - 2 hours",
      "imageUrl": "https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=800&q=80",
      "rating": 4.9,
      "reviewsCount": 185
    },
    {
      "providerKey": "prov-3",
      "categorySlug": "electrical",
      "name": "Electrical Safety Audit & Panel Upgrade",
      "description": "Certified inspection of breakers, wiring integrity, grounding check, GFCI upgrades, and high-load appliance safety.",
      "price": 120,
      "durationEstimate": "2 hours",
      "imageUrl": "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80",
      "rating": 4.98,
      "reviewsCount": 240
    },
    {
      "providerKey": "prov-4",
      "categorySlug": "painting",
      "name": "Interior Accent Wall & Room Painting",
      "description": "Meticulous surface prep, patching, sanding, taping, and two coats of premium low-VOC architectural paint.",
      "price": 180,
      "durationEstimate": "1 day",
      "imageUrl": "https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=800&q=80",
      "rating": 4.88,
      "reviewsCount": 112
    },
    {
      "providerKey": "prov-5",
      "categorySlug": "appliance-repair",
      "name": "Washer, Dryer & Kitchen Appliance Repair",
      "description": "Diagnostic scan and precision component replacement for refrigerators, dishwashers, dryers, and cooktops.",
      "price": 85,
      "durationEstimate": "1 - 2 hours",
      "imageUrl": "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80",
      "rating": 4.82,
      "reviewsCount": 146
    },
    {
      "providerKey": "prov-6",
      "categorySlug": "moving",
      "name": "Apartment & Home Moving Assistance",
      "description": "Heavy lifting, blanket wrapping, careful loading, and secure transit with a dedicated 2-person moving crew.",
      "price": 150,
      "durationEstimate": "3 - 5 hours",
      "imageUrl": "https://images.unsplash.com/photo-1600585152220-90363fe7e115?auto=format&fit=crop&w=800&q=80",
      "rating": 4.89,
      "reviewsCount": 204
    },
    {
      "providerKey": "prov-1",
      "categorySlug": "cleaning",
      "name": "Bathroom Tile & Grout Deep Restoration",
      "description": "High-temperature steam extraction, mold removal, anti-microbial treatment, and waterproof silicone re-sealing.",
      "price": 110,
      "durationEstimate": "2 - 3 hours",
      "imageUrl": "https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=800&q=80",
      "rating": 4.91,
      "reviewsCount": 97
    },
    {
      "providerKey": "prov-3",
      "categorySlug": "electrical",
      "name": "Smart Thermostat & Smart Lighting Install",
      "description": "Setup of Google Nest, Ecobee, Philips Hue, or Lutron Caseta systems with smartphone and voice integration.",
      "price": 99,
      "durationEstimate": "1 - 2 hours",
      "imageUrl": "https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=800&q=80",
      "rating": 4.96,
      "reviewsCount": 168
    }
  ]
} as const;
