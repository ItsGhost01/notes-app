import mongoose from "mongoose";

async function connectDB() {
    const MONGO_URL = process.env.MONGO_URL;

    try {
        await mongoose.connect(MONGO_URL);
        console.log("Database connected successfully");
    } catch (err) {
        console.log("Error connecting to database:", err.message);
        // Don't crash — retry or continue with degraded state
    }
}

export { connectDB };
