export function normalizeFeeData(source = {}) {
  const lineItems = source.lineItems ?? source.feeLineItems ?? [];

  const categorized = lineItems.reduce(
    (summary, item) => {
      const label = item.label?.toLowerCase?.() ?? "";
      const category =
        item.category ??
        (label.includes("penalty")
          ? "penalty"
          : label.includes("adjust")
            ? "adjustment"
            : label.includes("manual") || label.includes("surcharge")
              ? "extra"
              : "base");

      summary[category] = (summary[category] ?? 0) + Number(item.amount ?? 0);
      return summary;
    },
    { base: 0, extra: 0, penalty: 0, adjustment: 0 },
  );

  const total =
    source.finalTotal ??
    source.total ??
    source.amount ??
    source.fee ??
    lineItems.reduce((sum, item) => sum + Number(item.amount ?? 0), 0);

  return {
    checkInTime: source.checkInTime ?? source.entryTime ?? null,
    checkOutTime: source.checkOutTime ?? source.exitTime ?? null,
    duration: source.duration ?? "-",
    formula: source.formula ?? source.feeFormula ?? "-",
    baseFee: source.baseFee ?? categorized.base,
    extraFee: source.extraFee ?? categorized.extra,
    penaltyFee: source.penaltyFee ?? categorized.penalty,
    adjustmentFee: source.adjustmentFee ?? categorized.adjustment,
    finalTotal: total,
    lineItems,
    paymentStatus: source.paymentStatus ?? source.status ?? "-",
  };
}
