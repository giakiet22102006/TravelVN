export interface TourPriceInput {
  priceAdult: number;
  priceChild: number;
  priceBaby: number;
  priceNewAdult: number;
  priceNewChild: number;
  priceNewBaby: number;
}

export function validateTourPrices(prices: TourPriceInput): string | null {
  const pairs: Array<{ label: string; oldPrice: number; newPrice: number }> = [
    {
      label: "Người lớn",
      oldPrice: prices.priceAdult,
      newPrice: prices.priceNewAdult,
    },
    {
      label: "Trẻ em",
      oldPrice: prices.priceChild,
      newPrice: prices.priceNewChild,
    },
    {
      label: "Em bé",
      oldPrice: prices.priceBaby,
      newPrice: prices.priceNewBaby,
    },
  ];

  for (const { label, oldPrice, newPrice } of pairs) {
    if (oldPrice < 0 || newPrice < 0) {
      return `Giá ${label.toLowerCase()} không được là số âm`;
    }
    if (oldPrice > 0 && newPrice > oldPrice) {
      return `Giá mới (${label}) không được lớn hơn giá gốc`;
    }
  }

  return null;
}
