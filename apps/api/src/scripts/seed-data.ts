// Demo data for the seed script. Ratings, review counts and completed jobs are not stored here:
// the seed creates completed bookings and reviews from `customers` and `reviews`, then computes them.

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
      "cancellationPolicy": "STANDARD"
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
      "cancellationPolicy": "FLEXIBLE"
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
      "cancellationPolicy": "STANDARD"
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
      "cancellationPolicy": "STRICT"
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
      "cancellationPolicy": "FLEXIBLE"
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
      "cancellationPolicy": "STRICT"
    }
  ],
  "services": [
    {
      "providerKey": "prov-1",
      "categorySlug": "cleaning",
      "name": "Deep Home Cleaning & Sanitization",
      "description": "Thorough top-to-bottom scrub down of kitchens, bathrooms, floors, and baseboards using hospital-grade eco products.",
      "price": 139,
      "durationMinutes": 240,
      "imageUrl": "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80"
    },
    {
      "providerKey": "prov-2",
      "categorySlug": "plumbing",
      "name": "Emergency Plumbing & Drain Clearing",
      "description": "Fast-dispatch diagnosis for active burst pipes, clogged sewer mains, high-pressure snaking, and fixture leaks.",
      "price": 95,
      "durationMinutes": 120,
      "imageUrl": "https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=800&q=80"
    },
    {
      "providerKey": "prov-3",
      "categorySlug": "electrical",
      "name": "Electrical Safety Audit & Panel Upgrade",
      "description": "Certified inspection of breakers, wiring integrity, grounding check, GFCI upgrades, and high-load appliance safety.",
      "price": 120,
      "durationMinutes": 120,
      "imageUrl": "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80"
    },
    {
      "providerKey": "prov-4",
      "categorySlug": "painting",
      "name": "Interior Accent Wall & Room Painting",
      "description": "Meticulous surface prep, patching, sanding, taping, and two coats of premium low-VOC architectural paint.",
      "price": 180,
      "durationMinutes": 480,
      "imageUrl": "https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=800&q=80"
    },
    {
      "providerKey": "prov-5",
      "categorySlug": "appliance-repair",
      "name": "Washer, Dryer & Kitchen Appliance Repair",
      "description": "Diagnostic scan and precision component replacement for refrigerators, dishwashers, dryers, and cooktops.",
      "price": 85,
      "durationMinutes": 120,
      "imageUrl": "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80"
    },
    {
      "providerKey": "prov-6",
      "categorySlug": "moving",
      "name": "Apartment & Home Moving Assistance",
      "description": "Heavy lifting, blanket wrapping, careful loading, and secure transit with a dedicated 2-person moving crew.",
      "price": 150,
      "durationMinutes": 300,
      "imageUrl": "https://images.unsplash.com/photo-1600585152220-90363fe7e115?auto=format&fit=crop&w=800&q=80"
    },
    {
      "providerKey": "prov-1",
      "categorySlug": "cleaning",
      "name": "Bathroom Tile & Grout Deep Restoration",
      "description": "High-temperature steam extraction, mold removal, anti-microbial treatment, and waterproof silicone re-sealing.",
      "price": 110,
      "durationMinutes": 180,
      "imageUrl": "https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=800&q=80"
    },
    {
      "providerKey": "prov-3",
      "categorySlug": "electrical",
      "name": "Smart Thermostat & Smart Lighting Install",
      "description": "Setup of Google Nest, Ecobee, Philips Hue, or Lutron Caseta systems with smartphone and voice integration.",
      "price": 99,
      "durationMinutes": 120,
      "imageUrl": "https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=800&q=80"
    }
  ],
  "customers": [
    {
      "key": "cust-1",
      "name": "Priya Raman",
      "email": "priya.raman@servo.demo",
      "address": "14 Linden Avenue, Central District",
      "phone": "555-0141"
    },
    {
      "key": "cust-2",
      "name": "James O'Connor",
      "email": "james.oconnor@servo.demo",
      "address": "220 Harbor Street, Apt 5B, Eastside",
      "phone": "555-0187"
    },
    {
      "key": "cust-3",
      "name": "Sofia Martinez",
      "email": "sofia.martinez@servo.demo",
      "address": "8 Willow Court, Northgate",
      "phone": null
    },
    {
      "key": "cust-4",
      "name": "Daniel Okafor",
      "email": "daniel.okafor@servo.demo",
      "address": "41 Station Road, Westbrook",
      "phone": "555-0123"
    },
    {
      "key": "cust-5",
      "name": "Emily Chen",
      "email": "emily.chen@servo.demo",
      "address": "97 Maple Lane, Riverside",
      "phone": null
    }
  ],
  "reviews": [
    {
      "customerKey": "cust-1",
      "serviceName": "Deep Home Cleaning & Sanitization",
      "scheduledAt": "2026-07-11T09:00:00.000Z",
      "rating": 5,
      "comment": "Clara's team was on time and worked through every room with a checklist. The kitchen hasn't looked this good since we moved in."
    },
    {
      "customerKey": "cust-3",
      "serviceName": "Deep Home Cleaning & Sanitization",
      "scheduledAt": "2026-09-02T13:00:00.000Z",
      "rating": 5,
      "comment": "Booked a move-out clean and got our full deposit back. Friendly and very thorough."
    },
    {
      "customerKey": "cust-5",
      "serviceName": "Deep Home Cleaning & Sanitization",
      "scheduledAt": "2026-11-04T10:00:00.000Z",
      "rating": 4,
      "comment": "Great job overall. They ran about 30 minutes over, but nothing was missed.",
      "reply": "Thanks for your patience! The oven took longer than planned, so we now book an extra half hour for kitchens like yours."
    },
    {
      "customerKey": "cust-2",
      "serviceName": "Bathroom Tile & Grout Deep Restoration",
      "scheduledAt": "2026-08-19T10:00:00.000Z",
      "rating": 5,
      "comment": "The grout went from grey back to white. I didn't think that was possible."
    },
    {
      "customerKey": "cust-4",
      "serviceName": "Emergency Plumbing & Drain Clearing",
      "scheduledAt": "2026-06-28T18:30:00.000Z",
      "rating": 5,
      "comment": "Came out the same evening for a blocked main drain and explained exactly what caused it."
    },
    {
      "customerKey": "cust-1",
      "serviceName": "Emergency Plumbing & Drain Clearing",
      "scheduledAt": "2026-10-15T08:00:00.000Z",
      "rating": 4,
      "comment": "Fixed the leak quickly. Pricing was exactly as quoted."
    },
    {
      "customerKey": "cust-5",
      "serviceName": "Emergency Plumbing & Drain Clearing",
      "scheduledAt": "2026-11-21T16:00:00.000Z",
      "rating": 5,
      "comment": null
    },
    {
      "customerKey": "cust-2",
      "serviceName": "Electrical Safety Audit & Panel Upgrade",
      "scheduledAt": "2026-07-30T11:00:00.000Z",
      "rating": 5,
      "comment": "David found two loose connections in the panel and walked me through the report afterwards. Very reassuring."
    },
    {
      "customerKey": "cust-3",
      "serviceName": "Smart Thermostat & Smart Lighting Install",
      "scheduledAt": "2026-10-03T14:00:00.000Z",
      "rating": 5,
      "comment": "Installed the thermostat and six smart switches, then set them all up in the app with me."
    },
    {
      "customerKey": "cust-4",
      "serviceName": "Smart Thermostat & Smart Lighting Install",
      "scheduledAt": "2026-11-12T09:30:00.000Z",
      "rating": 4,
      "comment": "Tidy, careful work. One switch needed a second visit, which he did at no charge.",
      "reply": "Thanks for letting me come back. Glad everything works now!"
    },
    {
      "customerKey": "cust-5",
      "serviceName": "Interior Accent Wall & Room Painting",
      "scheduledAt": "2026-08-08T08:00:00.000Z",
      "rating": 5,
      "comment": "Hannah helped us pick the colour and the edges are perfectly crisp. Our living room feels brand new."
    },
    {
      "customerKey": "cust-1",
      "serviceName": "Interior Accent Wall & Room Painting",
      "scheduledAt": "2026-10-24T08:00:00.000Z",
      "rating": 4,
      "comment": "Lovely finish. It took a day longer than planned because of drying time, but she kept us updated."
    },
    {
      "customerKey": "cust-2",
      "serviceName": "Washer, Dryer & Kitchen Appliance Repair",
      "scheduledAt": "2026-09-17T15:00:00.000Z",
      "rating": 5,
      "comment": "Diagnosed the washer fault in ten minutes and had the part with him."
    },
    {
      "customerKey": "cust-3",
      "serviceName": "Washer, Dryer & Kitchen Appliance Repair",
      "scheduledAt": "2026-11-28T12:00:00.000Z",
      "rating": 3,
      "comment": "The fridge works again, but I had to wait two weeks for the part to arrive.",
      "reply": "Sorry about the wait. That part had to come from the manufacturer. I now check stock before booking a repair, so I can give you a real date up front."
    },
    {
      "customerKey": "cust-4",
      "serviceName": "Apartment & Home Moving Assistance",
      "scheduledAt": "2026-07-05T07:30:00.000Z",
      "rating": 5,
      "comment": "Maya's crew moved our two-bedroom flat in under four hours without a single scratch."
    },
    {
      "customerKey": "cust-5",
      "serviceName": "Apartment & Home Moving Assistance",
      "scheduledAt": "2026-09-26T08:00:00.000Z",
      "rating": 5,
      "comment": "Careful with the piano and great at packing the van. Would book again."
    }
  ],
  // Late cancellations from the past few weeks, so the counts and reasons show. Dates are
  // relative to the day you seed, so they stay inside the 12 months that are counted.
  "cancellations": [
    {
      "customerKey": "cust-2",
      "serviceName": "Deep Home Cleaning & Sanitization",
      "daysAgo": 24,
      "hoursBefore": 5,
      "by": "CUSTOMER",
      "reason": "My flight home was moved a day earlier, so nobody would have been in to let you in. Sorry for the short notice."
    },
    {
      "customerKey": "cust-4",
      "serviceName": "Apartment & Home Moving Assistance",
      "daysAgo": 41,
      "hoursBefore": 20,
      "by": "PROVIDER",
      "reason": "Our truck failed its safety check the evening before. We've offered the next free day instead."
    }
  ],
  // No-shows from the past few weeks: one a pro reported a few days ago (so it can still be
  // disputed), one a customer reported and the pro disputed. Dates are relative to the day you
  // seed, like the cancellations.
  "noShows": [
    {
      "customerKey": "cust-4",
      "serviceName": "Bathroom Tile & Grout Deep Restoration",
      "daysAgo": 3,
      "reportedBy": "PROVIDER",
      "note": "Rang the bell and called twice between 10:00 and 10:40. Nobody was home.",
      "disputeNote": null
    },
    {
      "customerKey": "cust-3",
      "serviceName": "Interior Accent Wall & Room Painting",
      "daysAgo": 19,
      "reportedBy": "CUSTOMER",
      "note": "Waited in all morning and nobody came or called.",
      "disputeNote": "I came at 9 as agreed, but the buzzer wasn't working and my calls went to voicemail. I left a note at the door."
    }
  ]
} as const;

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=80`;

/**
 * Room rentals (Phase 6). Hosts are existing demo accounts: hosting is something any account
 * can turn on, so a provider (Clara) and two customers host here.
 */
export const rentalSeedData = {
  hosts: [
    {
      email: "clara.vance@servo.demo",
      phone: "555-0110",
      isVerified: true,
      about:
        "I run a cleaning business from home and rent out the garden studio behind my house. Quiet street, easy parking, and I'm around if anything needs fixing.",
    },
    {
      email: "emily.chen@servo.demo",
      phone: "555-0199",
      isVerified: false,
      about:
        "Nurse working day shifts. I share a calm two-bedroom flat and I'm looking for a tidy flatmate who doesn't mind the odd early start.",
    },
    {
      email: "daniel.okafor@servo.demo",
      phone: "555-0123",
      isVerified: true,
      about:
        "I own a small house near the university and let rooms to students and people starting new jobs in the city. Bills are included in every room.",
    },
  ],
  listings: [
    {
      hostEmail: "clara.vance@servo.demo",
      title: "Garden studio with private entrance",
      description:
        "A self-contained studio at the back of my garden: double bed, small kitchen, shower room and a desk by the window. Ideal for a short work trip or a few nights between homes.",
      area: "Central District",
      address: "27 Orchard Row (studio at the back)",
      roomType: "ENTIRE_PLACE",
      stayType: "NIGHTLY",
      price: 68,
      deposit: null,
      availableFrom: "2026-11-01",
      minStay: 2,
      furnished: true,
      houseRules: "No smoking. Quiet after 10 pm. Check-in from 3 pm.",
      photos: [photo("1522708323590-d24dbb6b0267"), photo("1484154218962-a197022b5858"), photo("1552321554-5fefe8c9ef14"), photo("1513694203232-719a280e022f")],
    },
    {
      hostEmail: "emily.chen@servo.demo",
      title: "Bright double room in a calm two-bed flat",
      description:
        "Your own double room with a big wardrobe in a second-floor flat. You share the kitchen, living room and bathroom with me. Ten minutes' walk to the tram.",
      area: "East Hills",
      address: "Flat 4, 112 Larch Avenue",
      roomType: "PRIVATE_ROOM",
      stayType: "MONTHLY",
      price: 720,
      deposit: 720,
      availableFrom: "2027-01-01",
      minStay: 6,
      furnished: true,
      houseRules: "No pets. Guests overnight by arrangement. We split cleaning weekly.",
      photos: [photo("1505693416388-ac5ce068fe85"), photo("1493809842364-78817add7ffb"), photo("1556909114-f6e7ad7d3136")],
    },
    {
      hostEmail: "daniel.okafor@servo.demo",
      title: "Student room near the university, bills included",
      description:
        "Single room with a desk and fast Wi-Fi in a quiet four-bedroom house. Shared kitchen and two bathrooms. Rent covers heating, electricity, water and internet.",
      area: "Northside",
      address: "9 College Lane, Room 2",
      roomType: "PRIVATE_ROOM",
      stayType: "MONTHLY",
      price: 540,
      deposit: 540,
      availableFrom: "2026-12-01",
      minStay: 3,
      furnished: true,
      houseRules: "Quiet hours 11 pm to 7 am during term. No parties.",
      photos: [photo("1540518614846-7eded433c457"), photo("1598928506311-c55ded91a20c"), photo("1584622650111-993a426fbf0a")],
    },
    {
      hostEmail: "daniel.okafor@servo.demo",
      title: "Shared twin room for short stays",
      description:
        "A bed in a twin room for people who need somewhere simple for a few nights: job interviews, exams, moving week. Lockers, fresh linen and a shared kitchen.",
      area: "Northside",
      address: "9 College Lane, Room 4",
      roomType: "SHARED_ROOM",
      stayType: "NIGHTLY",
      price: 29,
      deposit: null,
      availableFrom: "2026-12-01",
      minStay: 1,
      furnished: true,
      houseRules: "Same-gender rooms. No smoking anywhere in the house.",
      photos: [photo("1586023492125-27b2c045efd7"), photo("1554995207-c18c203602cb"), photo("1631049307264-da0ec9d70304")],
    },
    {
      hostEmail: "daniel.okafor@servo.demo",
      title: "Unfurnished room with its own bathroom",
      description:
        "A large ground-floor room with an en-suite shower, for someone staying a while who wants to bring their own furniture. Shared kitchen and garden.",
      area: "Northside",
      address: "9 College Lane, Room 1",
      roomType: "PRIVATE_ROOM",
      stayType: "MONTHLY",
      price: 610,
      deposit: 1220,
      availableFrom: "2027-02-01",
      minStay: 12,
      furnished: false,
      houseRules: null,
      photos: [photo("1560448204-e02f11c3d0e2"), photo("1502672260266-1c1ef2d93688"), photo("1617806118233-18e1de247200")],
    },
  ],
  /** Fixed dates; the seed matches on renter, room and move-in day so it can run again. */
  stays: [
    {
      renterEmail: "james.oconnor@servo.demo",
      listingTitle: "Garden studio with private entrance",
      startDate: "2026-11-06",
      endDate: "2026-11-09",
      status: "ENDED",
      message: "In town for a conference, arriving around 6 pm.",
      reviews: {
        renter: {
          rating: 5,
          comment: "Spotless studio, quiet at night, and Clara left a map of good cafés. Would stay again.",
        },
        host: { rating: 5, comment: "James was easy to host: on time, tidy, and left the studio as he found it." },
      },
    },
    {
      renterEmail: "sofia.martinez@servo.demo",
      listingTitle: "Shared twin room for short stays",
      startDate: "2026-11-20",
      endDate: "2026-11-23",
      status: "ENDED",
      message: "Here for exams at the university, I'll be out most of the day.",
      reviews: {
        renter: { rating: 4, comment: "Simple and clean, great for a few nights. The shared kitchen got busy in the evenings." },
        host: { rating: 5, comment: "Friendly and considerate with the other guests. Welcome back any time." },
      },
    },
    {
      renterEmail: "priya.raman@servo.demo",
      listingTitle: "Bright double room in a calm two-bed flat",
      startDate: "2027-01-01",
      endDate: "2027-07-01",
      status: "PENDING",
      message: "Hi Emily, I'm starting a job at the hospital in January. I'm tidy and quiet.",
    },
  ],
} as const;
