import gaiJatraImg from "@/assets/events/gai-jatra.jpg";
import tiharDeusiImg from "@/assets/events/tihar-deusi.jpg";
import gurungCookingImg from "@/assets/experiences/gurung-cooking.jpg";
import type { ImageSource } from "./experiences";

export type EventCategory =
  | "Festival"
  | "Cultural"
  | "Religious"
  | "Market"
  | "Adventure"
  | "Music"
  | "Community"
  | "Workshop"
  | "Food"
  | "Sports"
  | "Art";

export type LocalEvent = {
  id: number;
  title: string;
  date: string; // ISO
  endDate?: string;
  category: EventCategory;
  place: string;
  lat: number;
  lng: number;
  description: string;
  price: string;
  organizer: string;
  image: ImageSource;
};

export const LOCAL_EVENTS: LocalEvent[] = [
  {
    id: 1,
    title: "Tamang Lhosar Festival",
    date: "2027-02-06T09:00:00",
    endDate: "2027-02-06T20:00:00",
    category: "Festival",
    place: "Syabrubesi Village Square",
    lat: 28.1633,
    lng: 85.3385,
    description:
      "Witness the Tamang New Year with traditional Selo dances, Damphu drum performances, and authentic Tamang cuisine prepared by local women's cooperatives.",
    price: "Free",
    organizer: "Tamang Cultural Society",
    image: gurungCookingImg,
  },
  {
    id: 2,
    title: "Langtang Yak Cheese Tasting",
    date: "2027-06-08T11:00:00",
    category: "Market",
    place: "Kyanjin Gompa Dairy",
    lat: 28.2103,
    lng: 85.565,
    description:
      "Sample Switzerland-inspired yak cheese made at 3,870m. Meet the cheesemakers, tour the dairy, and pair tastings with local apple brandy.",
    price: "NPR 800",
    organizer: "Kyanjin Cheese Factory",
    image:
      "https://images.unsplash.com/photo-1452195100486-9cc805987862?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 3,
    title: "Full-Moon Mani Rimdu Prayer",
    date: "2026-11-24T17:30:00",
    category: "Religious",
    place: "Kyanjin Gompa Monastery",
    lat: 28.211,
    lng: 85.5655,
    description:
      "Join Buddhist monks for the sacred full-moon ceremony with butter lamps, masked Cham dances, and protective blessings for trekkers.",
    price: "Donation",
    organizer: "Kyanjin Monastery",
    image:
      "https://images.unsplash.com/photo-1605369572399-05d8d64a0f5a?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 4,
    title: "Sunrise Hike to Tserko Ri",
    date: "2026-11-15T04:00:00",
    category: "Adventure",
    place: "Kyanjin Gompa Trailhead",
    lat: 28.212,
    lng: 85.566,
    description:
      "Guided pre-dawn ascent (4,985m) with certified local guides. Watch sunrise paint Langtang Lirung gold. Tea & breakfast included on descent.",
    price: "NPR 2,500",
    organizer: "Langtang Guides Co-op",
    image:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 5,
    title: "Saturday Farmers' Market",
    date: "2026-11-07T08:00:00",
    endDate: "2026-11-07T13:00:00",
    category: "Market",
    place: "Dhunche Bazaar",
    lat: 28.11,
    lng: 85.298,
    description:
      "Weekly hill market with seasonal apples, hand-spun pashmina, foraged mushrooms, and Tibetan singing bowls direct from artisans.",
    price: "Free entry",
    organizer: "Rasuwa District Council",
    image:
      "https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 6,
    title: "Himalayan Folk Music Night",
    date: "2026-11-14T19:00:00",
    category: "Music",
    place: "Lama Hotel Common House",
    lat: 28.188,
    lng: 85.442,
    description:
      "Acoustic evening with Madal drums, sarangi strings, and call-and-response folk songs around the central hearth. Chiya tea served all night.",
    price: "NPR 500",
    organizer: "Lama Hotel Homestay",
    image:
      "https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 7,
    title: "Indra Jatra — Chariot of the Living Goddess",
    date: "2027-09-15T14:00:00",
    endDate: "2027-09-15T22:00:00",
    category: "Festival",
    place: "Kathmandu Durbar Square",
    lat: 27.7045,
    lng: 85.3076,
    description:
      "Eight-day Newar festival honoring Indra. Watch the Kumari's chariot procession, Lakhe masked dancers, and the raising of the wooden Yosin pole in front of Hanuman Dhoka.",
    price: "Free",
    organizer: "Kathmandu Metropolitan City",
    image:
      "https://images.unsplash.com/photo-1605640840605-14ac1855827b?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 8,
    title: "Bisket Jatra — New Year Chariot Pull",
    date: "2027-04-14T11:00:00",
    endDate: "2027-04-18T20:00:00",
    category: "Festival",
    place: "Bhaktapur Durbar Square",
    lat: 27.6722,
    lng: 85.428,
    description:
      "Bhaktapur's wild Nepali New Year festival: rival neighborhoods pull massive wooden chariots of Bhairava and Bhadrakali through narrow brick lanes.",
    price: "Free",
    organizer: "Bhaktapur Municipality",
    image: gaiJatraImg,
  },
  {
    id: 9,
    title: "Holi / Fagu Purnima Color Festival",
    date: "2027-03-22T11:00:00",
    endDate: "2027-03-22T18:00:00",
    category: "Festival",
    place: "Thamel & Basantapur Square",
    lat: 27.7151,
    lng: 85.3107,
    description:
      "Hill Holi: streets explode with abir powder, water balloons, and dhime drums. Join the open-air dance parties around Basantapur and Thamel.",
    price: "Free",
    organizer: "Thamel Tourism Board",
    image: tiharDeusiImg,
  },
  {
    id: 10,
    title: "Gai Jatra — Cow Procession & Satire",
    date: "2027-08-25T10:00:00",
    category: "Festival",
    place: "Patan Durbar Square",
    lat: 27.6727,
    lng: 85.3253,
    description:
      "Newar festival of remembrance: families parade cow-costumed children for relatives lost in the past year. Evening street-theatre roasts politicians.",
    price: "Free",
    organizer: "Patan Heritage Trust",
    image: gaiJatraImg,
  },
  {
    id: 11,
    title: "Tihar Deusi-Bhailo Night",
    date: "2026-11-09T18:30:00",
    category: "Community",
    place: "Patan Old Town Lanes",
    lat: 27.6766,
    lng: 85.3188,
    description:
      "Festival of Lights neighborhood walk: kids and elders sing Deusi-Bhailo door to door under oil lamps and marigold garlands. Sel roti and sweets shared everywhere.",
    price: "Free",
    organizer: "Patan Neighborhood Tol",
    image: tiharDeusiImg,
  },
  {
    id: 12,
    title: "Full-Moon Puja at Boudhanath",
    date: "2026-11-24T17:00:00",
    category: "Religious",
    place: "Boudhanath Stupa",
    lat: 27.7215,
    lng: 85.362,
    description:
      "Walk the kora with thousands of pilgrims as butter lamps ring the great stupa. Tibetan monks chant from surrounding gompas at dusk.",
    price: "Free",
    organizer: "Boudhanath Area Development Committee",
    image:
      "https://images.unsplash.com/photo-1571536802807-30451e3955d8?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 13,
    title: "Pashupatinath Evening Bagmati Aarti",
    date: "2026-11-01T18:00:00",
    category: "Religious",
    place: "Pashupatinath Temple Ghats",
    lat: 27.7106,
    lng: 85.3488,
    description:
      "Riverside fire ritual: priests swing brass lamps to chanting and bells along the Bagmati. Open to all respectful visitors.",
    price: "Free",
    organizer: "Pashupati Area Development Trust",
    image:
      "https://images.unsplash.com/photo-1582547099260-3b1c8c0a5b6c?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 14,
    title: "Intro to Thangka Painting",
    date: "2026-11-08T10:00:00",
    endDate: "2026-11-08T14:00:00",
    category: "Workshop",
    place: "Patan Thangka Atelier",
    lat: 27.6794,
    lng: 85.3175,
    description:
      "Half-day class with a third-generation thangka master. Learn the geometry, mineral pigments, and meditative brushwork behind Tibetan sacred art.",
    price: "NPR 2,200",
    organizer: "Lokta Arts Collective",
    image:
      "https://images.unsplash.com/photo-1582719188393-bb71ca45dbb9?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 15,
    title: "Momo-Making Class with a Newar Family",
    date: "2026-11-12T16:00:00",
    endDate: "2026-11-12T19:00:00",
    category: "Workshop",
    place: "Thamel Home Kitchen",
    lat: 27.7155,
    lng: 85.312,
    description:
      "Hands-on dumpling night: fold buff and veg momos, mix achar, and share dinner with the host family. Recipes to take home.",
    price: "NPR 1,500",
    organizer: "Sita's Home Kitchen",
    image:
      "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 16,
    title: "Samay Baji — Newari Feast Evening",
    date: "2026-11-20T19:00:00",
    category: "Food",
    place: "Bhaktapur Pottery Square",
    lat: 27.6701,
    lng: 85.4276,
    description:
      "Traditional 12-element Newari platter served on brass with chhwela, bara, baji, and aila. Live madal music throughout.",
    price: "NPR 1,800",
    organizer: "Newa Lajya Cooperative",
    image:
      "https://images.unsplash.com/photo-1604908554007-1f1f3c5b3f3a?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 17,
    title: "Sarangkot Paragliding Meetup",
    date: "2026-11-05T09:00:00",
    category: "Sports",
    place: "Sarangkot Launch Site",
    lat: 28.2439,
    lng: 83.9486,
    description:
      "Tandem flights over Phewa Lake with licensed pilots. Briefing, gear, and 25-minute thermals. Spectator-friendly viewpoint at the launch.",
    price: "NPR 9,500",
    organizer: "Pokhara Paragliding Pilots Assoc.",
    image:
      "https://images.unsplash.com/photo-1531386151447-fd76ad50012f?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 18,
    title: "Patan Street-Art & Courtyard Walk",
    date: "2026-11-03T15:00:00",
    endDate: "2026-11-03T17:30:00",
    category: "Art",
    place: "Patan Bahals & Backstreets",
    lat: 27.675,
    lng: 85.3239,
    description:
      "Guided walk through hidden Newar courtyards and contemporary murals. Meet two local artists in their studios. Ends with chiya on a rooftop.",
    price: "NPR 900",
    organizer: "Yala Walks",
    image:
      "https://images.unsplash.com/photo-1582719478174-71b1f6f0c8e1?auto=format&fit=crop&w=800&q=80",
  },
];

export const EVENT_CATEGORY_COLOR: Record<EventCategory, string> = {
  Festival: "bg-terracotta-tint text-terracotta border-terracotta/20",
  Cultural: "bg-pine-tint text-pine border-pine/20",
  Religious: "bg-sand text-stone-700 border-stone-200",
  Market: "bg-terracotta-tint text-terracotta border-terracotta/20",
  Adventure: "bg-pine-tint text-pine border-pine/20",
  Music: "bg-sand text-stone-700 border-stone-200",
  Community: "bg-terracotta-tint text-terracotta border-terracotta/20",
  Workshop: "bg-pine-tint text-pine border-pine/20",
  Food: "bg-sand text-stone-700 border-stone-200",
  Sports: "bg-terracotta-tint text-terracotta border-terracotta/20",
  Art: "bg-pine-tint text-pine border-pine/20",
};
