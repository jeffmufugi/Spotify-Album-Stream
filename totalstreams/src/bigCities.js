// Spotify names the district or suburb a venue is in, sometimes in the local script. Within 10 km
// of these centers the city says more: Tokyo for 江東区, Perth for Burswood.
const CITIES = [
  ["Tokyo", 35.68, 139.76], ["Osaka", 34.69, 135.5], ["Nagoya", 35.18, 136.91], ["Seoul", 37.55, 126.99],
  ["Busan", 35.16, 129.06], ["Taipei", 25.04, 121.54], ["Hong Kong", 22.3, 114.17], ["Shanghai", 31.23, 121.47],
  ["Beijing", 39.91, 116.4], ["Bangkok", 13.75, 100.52], ["Manila", 14.58, 121.0], ["Jakarta", -6.2, 106.83],
  ["Kuala Lumpur", 3.14, 101.69], ["Mumbai", 19.07, 72.87], ["Delhi", 28.63, 77.22], ["Dubai", 25.2, 55.27],
  ["Sydney", -33.87, 151.21], ["Melbourne", -37.81, 144.96], ["Brisbane", -27.47, 153.03], ["Perth", -31.95, 115.86],
  ["Adelaide", -34.93, 138.6], ["Auckland", -36.85, 174.76], ["London", 51.51, -0.13], ["Paris", 48.86, 2.35],
  ["Berlin", 52.52, 13.4], ["Hamburg", 53.55, 9.99], ["Munich", 48.14, 11.58], ["Cologne", 50.94, 6.96],
  ["Amsterdam", 52.37, 4.9], ["Brussels", 50.85, 4.35], ["Madrid", 40.42, -3.7], ["Barcelona", 41.39, 2.17],
  ["Lisbon", 38.72, -9.14], ["Rome", 41.9, 12.5], ["Milan", 45.46, 9.19], ["Vienna", 48.21, 16.37],
  ["Prague", 50.08, 14.44], ["Warsaw", 52.23, 21.01], ["Budapest", 47.5, 19.04], ["Zurich", 47.38, 8.54],
  ["Copenhagen", 55.68, 12.57], ["Stockholm", 59.33, 18.07], ["Oslo", 59.91, 10.75], ["Helsinki", 60.17, 24.94],
  ["Athens", 37.98, 23.73], ["Istanbul", 41.01, 28.98], ["Mexico City", 19.43, -99.13], ["São Paulo", -23.55, -46.63],
  ["Rio de Janeiro", -22.91, -43.2], ["Buenos Aires", -34.6, -58.38], ["Santiago", -33.45, -70.67], ["Bogotá", 4.65, -74.08],
  ["Lima", -12.05, -77.04], ["Johannesburg", -26.2, 28.05], ["Cape Town", -33.92, 18.42], ["Lagos", 6.5, 3.38],
];

// More to choose from as the visitor's own city.
const MORE_CITIES = [
  ["Los Angeles", 34.05, -118.24], ["New York", 40.71, -74.01], ["Chicago", 41.88, -87.63], ["Houston", 29.76, -95.37],
  ["Dallas", 32.78, -96.8], ["Austin", 30.27, -97.74], ["San Antonio", 29.42, -98.49], ["Phoenix", 33.45, -112.07],
  ["San Diego", 32.72, -117.16], ["San Francisco", 37.77, -122.42], ["Sacramento", 38.58, -121.49], ["Seattle", 47.61, -122.33],
  ["Portland", 45.52, -122.68], ["Las Vegas", 36.17, -115.14], ["Salt Lake City", 40.76, -111.89], ["Denver", 39.74, -104.99],
  ["Minneapolis", 44.98, -93.27], ["Kansas City", 39.1, -94.58], ["St. Louis", 38.63, -90.2], ["Milwaukee", 43.04, -87.91],
  ["Detroit", 42.33, -83.05], ["Cleveland", 41.5, -81.69], ["Columbus", 39.96, -83.0], ["Cincinnati", 39.1, -84.51],
  ["Indianapolis", 39.77, -86.16], ["Nashville", 36.16, -86.78], ["Memphis", 35.15, -90.05], ["New Orleans", 29.95, -90.07],
  ["Atlanta", 33.75, -84.39], ["Charlotte", 35.23, -80.84], ["Raleigh", 35.78, -78.64], ["Tampa", 27.95, -82.46],
  ["Orlando", 28.54, -81.38], ["Miami", 25.76, -80.19], ["Philadelphia", 39.95, -75.17],
  ["Pittsburgh", 40.44, -80.0], ["Boston", 42.36, -71.06], ["Honolulu", 21.31, -157.86], ["Toronto", 43.65, -79.38],
  ["Montreal", 45.5, -73.57], ["Ottawa", 45.42, -75.7], ["Vancouver", 49.28, -123.12], ["Calgary", 51.05, -114.07],
  ["Edmonton", 53.55, -113.49], ["Winnipeg", 49.9, -97.14], ["Guadalajara", 20.67, -103.35], ["Monterrey", 25.69, -100.32],
  ["Manchester", 53.48, -2.24], ["Birmingham", 52.48, -1.9], ["Leeds", 53.8, -1.55], ["Glasgow", 55.86, -4.25],
  ["Cardiff", 51.48, -3.18], ["Belfast", 54.6, -5.93], ["Dublin", 53.35, -6.26], ["Lyon", 45.76, 4.84],
  ["Marseille", 43.3, 5.37], ["Frankfurt", 50.11, 8.68], ["Seville", 37.39, -5.98], ["Porto", 41.15, -8.61],
  ["Singapore", 1.29, 103.85], ["Nairobi", -1.29, 36.82], ["Lusaka", -15.39, 28.32], ["Accra", 5.6, -0.19],
  ["Cairo", 30.04, 31.24], ["Tel Aviv", 32.08, 34.78],
];

export const CITY_CHOICES = [...CITIES, ...MORE_CITIES].map(([name, lat, lon]) => ({ name, lat, lon }));

// Close enough for distances within a region.
export const kmBetween = (a, b) =>
  Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 111 * Math.cos((b.lat * Math.PI) / 180));

export const cityOf = ({ location, coordinates }) => {
  if (!coordinates) return location.name;
  const venue = { lat: coordinates.latitude, lon: coordinates.longitude };
  const isNear = ([, lat, lon]) => kmBetween(venue, { lat, lon }) < 10;
  return CITIES.find(isNear)?.[0] ?? location.name;
};
