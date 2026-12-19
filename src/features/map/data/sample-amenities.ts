import type { Amenity } from "../types";

/**
 * Real places near the sample areas, with approximate positions, so the map
 * has context to show. A sample only: the backend will serve complete,
 * maintained data. Only `mock-places-service.ts` may import this file.
 */
export const sampleAmenities: Amenity[] = [
  // Metro (Red Line)
  { id: "metro-burj-khalifa", name: "Burj Khalifa / Dubai Mall Metro", category: "metro", location: [55.2696, 25.2013] },
  { id: "metro-business-bay", name: "Business Bay Metro", category: "metro", location: [55.2604, 25.1913] },
  { id: "metro-financial-centre", name: "Financial Centre Metro", category: "metro", location: [55.277, 25.2112] },
  { id: "metro-emirates-towers", name: "Emirates Towers Metro", category: "metro", location: [55.2823, 25.2177] },
  { id: "metro-mall-of-the-emirates", name: "Mall of the Emirates Metro", category: "metro", location: [55.2004, 25.1213] },
  { id: "metro-internet-city", name: "Dubai Internet City Metro", category: "metro", location: [55.1735, 25.1015] },
  { id: "metro-marina", name: "Dubai Marina Metro", category: "metro", location: [55.1475, 25.0802] },
  { id: "metro-dmcc", name: "DMCC Metro", category: "metro", location: [55.1386, 25.071] },

  // Shopping centres
  { id: "mall-dubai-mall", name: "The Dubai Mall", category: "mall", location: [55.2796, 25.1985] },
  { id: "mall-emirates", name: "Mall of the Emirates", category: "mall", location: [55.2006, 25.1181] },
  { id: "mall-marina", name: "Dubai Marina Mall", category: "mall", location: [55.1404, 25.0767] },
  { id: "mall-nakheel", name: "Nakheel Mall", category: "mall", location: [55.1386, 25.1123] },
  { id: "mall-city-walk", name: "City Walk", category: "mall", location: [55.261, 25.2077] },
  { id: "mall-dubai-hills", name: "Dubai Hills Mall", category: "mall", location: [55.2392, 25.1027] },
  { id: "mall-mercato", name: "Mercato", category: "mall", location: [55.2525, 25.216] },

  // Hospitals
  { id: "hospital-kings-college", name: "King's College Hospital", category: "hospital", location: [55.2416, 25.1057] },
  { id: "hospital-saudi-german", name: "Saudi German Hospital", category: "hospital", location: [55.1798, 25.0968] },
  { id: "hospital-mediclinic-city", name: "Mediclinic City Hospital", category: "hospital", location: [55.3218, 25.229] },
  { id: "hospital-emirates-jumeirah", name: "Emirates Hospital Jumeirah", category: "hospital", location: [55.2445, 25.2075] },

  // Schools
  { id: "school-dubai-college", name: "Dubai College", category: "school", location: [55.168, 25.1004] },
  { id: "school-kings-al-barsha", name: "Kings' School Al Barsha", category: "school", location: [55.201, 25.107] },
  { id: "school-dia-emirates-hills", name: "Dubai International Academy", category: "school", location: [55.166, 25.07] },
  { id: "school-jumeirah-college", name: "Jumeirah College", category: "school", location: [55.248, 25.201] },
  { id: "school-dubai-hills", name: "GEMS Wellington Academy", category: "school", location: [55.2475, 25.1185] },

  // Restaurants
  { id: "restaurant-atmosphere", name: "At.mosphere", category: "restaurant", location: [55.2744, 25.1972] },
  { id: "restaurant-pierchic", name: "Pierchic", category: "restaurant", location: [55.1888, 25.1316] },
  { id: "restaurant-pier-7", name: "Pier 7", category: "restaurant", location: [55.1395, 25.0773] },
  { id: "restaurant-the-pointe", name: "The Pointe", category: "restaurant", location: [55.1411, 25.1435] },
  { id: "restaurant-bay-square", name: "Bay Square", category: "restaurant", location: [55.2805, 25.1855] },
  { id: "restaurant-la-mer", name: "La Mer", category: "restaurant", location: [55.2525, 25.2275] },
];
