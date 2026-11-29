import dotenv from "dotenv";
import mongoose from "mongoose";
import Sale from "../models/Sale.js";

dotenv.config();

function addDate(first, frequency, index) {
  const d = new Date(first);

  if (frequency === "Weekly") {
    d.setDate(d.getDate() + index * 7);
    return d;
  }

  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + index);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d;
}

try {
  await mongoose.connect(process.env.MONGO_URI);

  const sales = await Sale.find({
    numberOfInstallments: { $gt: 0 },
    firstDueDate: { $ne: null },
    $or: [
      { installmentSchedule: { $exists: false } },
      { installmentSchedule: { $size: 0 } }
    ]
  });

  let updated = 0;

  for (const sale of sales) {
    const count = sale.numberOfInstallments;
    const amount = Number(sale.installmentAmount || 0);
    let remaining = Number((sale.salePrice - sale.downPayment).toFixed(2));

    if (!amount || remaining <= 0) continue;

    const schedule = [];

    for (let i = 0; i < count && remaining > 0; i++) {
      const a = i === count - 1 ? remaining : Math.min(amount, remaining);

      schedule.push({
        installmentNumber: i + 1,
        amount: Number(a.toFixed(2)),
        dueDate: addDate(sale.firstDueDate, sale.installmentFrequency, i)
      });

      remaining = Number((remaining - a).toFixed(2));
    }

    await Sale.updateOne(
      { _id: sale._id },
      { $set: { installmentSchedule: schedule } }
    );
    updated++;
  }

  console.log(`Updated ${updated} sale(s).`);
} catch (error) {
  console.error("Error:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}