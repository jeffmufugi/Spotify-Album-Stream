// "5.7B"
export const shortCount = (count) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(count);
