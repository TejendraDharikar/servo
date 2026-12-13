import type { TestimonialItem } from "../types/testimonial.js";

export const MOCK_TESTIMONIALS: TestimonialItem[] = [
  {
    id: "test-1",
    author: "Samantha Ward",
    role: "Homeowner",
    location: "Metro West",
    rating: 5,
    content: "David arrived on time, pinpointed the tripping breaker in 10 minutes, and rewired the subpanel cleanly. Best electrical service I've ever booked.",
    serviceUsed: "Electrical Safety Audit",
    avatarUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "test-2",
    author: "Liam O'Connor",
    role: "Condo Owner",
    location: "Central District",
    rating: 5,
    content: "Clara's deep cleaning team left my apartment looking brand new right before our lease inspection. The booking process on Servo took less than two minutes.",
    serviceUsed: "Deep Home Cleaning",
    avatarUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "test-3",
    author: "Dr. Rachel Chen",
    role: "Resident Physician",
    location: "Northside",
    rating: 5,
    content: "When our main valve began leaking at 7 PM on a Sunday, Mateo was here within 30 minutes with the exact replacement brass coupling. Incredible relief.",
    serviceUsed: "Emergency Plumbing",
    avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
  },
];
