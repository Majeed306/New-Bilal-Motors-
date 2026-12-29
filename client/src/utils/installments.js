const round2 = (n) => Math.round(Number(n || 0) * 100) / 100;

const businessDateKey = (date) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit"
}).format(new Date(date));

export function getLocalDateInputValue(date = new Date()) {
  return businessDateKey(date);
}

export function getCar(sale) {
  return sale?.car || sale?.carDetails || null;
}

export function getCarName(sale) {
  const car = getCar(sale);
  if (!car) return "Vehicle details missing";
  return `${car.company || car.brand || ""} ${car.model || ""}`.trim() || "Vehicle details missing";
}

export function getRegistration(sale) {
  const car = getCar(sale);
  return car?.registration || car?.registrationNumber || "";
}

export function getInstallmentPaid(sale) {
  const collected = (sale?.payments || []).filter((payment) => !payment.voidedAt).reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  );
  return Math.max(0, round2(collected - Number(sale?.installmentSchedulePaidOffset || 0)));
}

export function getPaid(sale) {
  const allCollectedInstallments = (sale?.payments || []).filter((payment) => !payment.voidedAt).reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  );
  return Number(sale?.downPaymentVoid?.voidedAt ? 0 : sale?.downPayment || 0) + allCollectedInstallments;
}

export function getRemaining(sale) {
  return Math.max(0, round2(Number(sale?.salePrice || 0) - getPaid(sale)));
}

// Works with the new custom schedule AND old sales (first date + frequency).
export function getSchedule(sale) {
  if (sale?.installmentSchedule?.length) {
    return sale.installmentSchedule.map((item, index) => ({
      number: item.installmentNumber || index + 1,
      amount: Number(item.amount || 0),
      dueDate: new Date(item.dueDate)
    }));
  }

  const count = Number(sale?.numberOfInstallments || 0);
  const firstDate = new Date(sale?.firstDueDate);

  if (!count || Number.isNaN(firstDate.getTime())) return [];

  const amount = Number(sale.installmentAmount || 0);
  const balance = Math.max(
    0,
    Number(sale.salePrice || 0) - Number(sale.downPaymentVoid?.voidedAt ? 0 : sale.downPayment || 0)
  );

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(firstDate);

    if (sale.installmentFrequency === "Weekly") {
      date.setDate(date.getDate() + index * 7);
    } else {
      const day = date.getDate();
      date.setDate(1);
      date.setMonth(date.getMonth() + index);
      const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      date.setDate(Math.min(day, lastDay));
    }

    return {
      number: index + 1,
      amount:
        index === count - 1
          ? Math.max(0, round2(balance - amount * (count - 1)))
          : amount,
      dueDate: date
    };
  });
}

// Payments are applied to installments in order.
export function getInstallmentRows(sale) {
  let pool = getInstallmentPaid(sale);
  const today = businessDateKey(new Date());

  return getSchedule(sale).map((item) => {
    const paid = Math.min(item.amount, pool);
    pool = Math.max(0, pool - paid);

    const outstanding = Math.max(0, round2(item.amount - paid));
    const due = businessDateKey(item.dueDate);

    let status = "Upcoming";
    if (outstanding <= 0) status = "Paid";
    else if (due < today) status = "Overdue";
    else if (due === today) status = "Due Today";

    return { ...item, paid, outstanding, status };
  });
}

export function getNextDueDate(sale) {
  if (getRemaining(sale) === 0) return null;
  const next = getInstallmentRows(sale).find((row) => row.outstanding > 0);
  return next ? next.dueDate : null;
}

export function getPaymentStatus(sale) {
  if (getRemaining(sale) === 0) return "Fully Paid";

  const rows = getInstallmentRows(sale);
  if (rows.some((row) => row.status === "Overdue")) return "Overdue";
  if (rows.some((row) => row.status === "Due Today")) return "Due Today";
  if (rows.some((row) => row.status === "Upcoming")) return "Upcoming";

  return "Date unavailable";
}
