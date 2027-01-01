// Made-up events to see the design with, before there is a key or a database. Never part of the live site.
const ahead = (days, time) => `${new Date(Date.now() + days * 864e5).toISOString().slice(0, 10)}T${time}`;
export const samplePicks = (city) => [
  { id: "p1", title: "Sample house party", url: "https://partiful.com/", at: ahead(2, "21:00"), venue: "Sample neighborhood", city, price: 0, kind: "party" },
  { id: "p2", title: "Sample rooftop day party with a name long enough to wrap", url: "https://posh.vip/", at: ahead(9, "16:30"), venue: "Sample rooftop", city, price: 15, kind: "party" },
];
export const sampleEvents = (city) => [...Array(14)].map((_, index) => ({
  id: `s${index}`, title: `Sample concert ${index + 1}`, url: `https://www.ticketmaster.com/?sample=${index}`, at: ahead(1 + index * 2, index % 5 ? "20:00" : "00:00"),
  venue: index % 4 === 3 ? "Sample Arena" : "Sample Club", city, kind: "show", ...(index % 3 && { price: 12.5 * index, currency: "USD" }),
}));
