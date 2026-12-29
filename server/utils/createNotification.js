import Notification from "../models/Notification.js";

export async function createNotification({ type, title, message, link, dedupKey, createdAt, readAt }) {
  try {
    const notification = { type, title, message, link, dedupKey };
    if (createdAt) notification.createdAt = createdAt;
    if (readAt !== undefined) notification.readAt = readAt;
    return await Notification.findOneAndUpdate(
      { dedupKey },
      { $setOnInsert: notification },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) console.error("CREATE NOTIFICATION ERROR:", error);
    return null;
  }
}
