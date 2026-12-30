// Apple's genre names, by the filter they go under on the site. The first match counts.
export const FILTERS = [
  ["Comedy", /comedy|spoken/i], // Left out of the concerts
  ["Latin", /latin|m[uú]sica|urbano|reggaeton|salsa|bachata/i],
  ["Hip-hop", /hip-hop|rap/i],
  ["R&B", /r&b|soul|funk/i],
  ["Country", /country|americana|bluegrass/i],
  ["Electronic", /electronic|dance|house|techno|dubstep/i],
  ["Rock & indie", /rock|alternative|indie|metal|punk|folk|songwriter/i],
  ["Pop", /pop/i],
];

export const familyOf = (genre) => FILTERS.find(([, names]) => names.test(genre ?? ""))?.[0];
