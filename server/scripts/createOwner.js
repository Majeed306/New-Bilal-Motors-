
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

dotenv.config();

const OWNER_NAME = process.env.OWNER_NAME?.trim();
const OWNER_EMAIL = process.env.OWNER_EMAIL?.trim().toLowerCase();
const OWNER_PASSWORD = process.env.OWNER_PASSWORD;

async function createOwner() {
    try {
        if (!process.env.MONGO_URI || !OWNER_NAME || !OWNER_EMAIL || !OWNER_PASSWORD) {
            throw new Error("Set MONGO_URI, OWNER_NAME, OWNER_EMAIL, and OWNER_PASSWORD in server/.env first.");
        }
        if (OWNER_PASSWORD.length < 12) {
            throw new Error("OWNER_PASSWORD must be at least 12 characters long.");
        }

        await mongoose.connect(process.env.MONGO_URI);

        const existingUser = await User.findOne({
            email: OWNER_EMAIL
        });

        if (existingUser) {
            throw new Error(
                "An account with OWNER_EMAIL already exists. No role was changed; use a new email or promote the account only after verifying its owner."
            );
        }

        const hashedPassword = await bcrypt.hash(
            OWNER_PASSWORD,
            10
        );

        await User.create({
            name: OWNER_NAME,
            email: OWNER_EMAIL,
            password: hashedPassword,
            role: "owner"
        });

        console.log("Owner account created successfully!");
        console.log("Email:", OWNER_EMAIL);

    } catch (error) {
        console.error("Error:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

createOwner();
