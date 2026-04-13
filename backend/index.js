import dns from "node:dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);

import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import jwt from "jsonwebtoken";
import { connectDB } from "./config/db.js";
import { authenticateToken } from "./utilities.js";
import { User } from "./models/user.model.js";
import { Note } from "./models/note.model.js";


dotenv.config();

const app = express();

// Middleware
app.use(express.json());
app.use(cors({ origin: "*" }));

// Database Connection
connectDB();

// Default Route
app.get("/", (req, res) => {
    res.json({ data: "hello" });
});

// Create Account API
app.post("/create-account", async (req, res) => {
    const { fullName, email, password } = req.body;

    if (!fullName) {
        return res.status(400).json({ error: true, message: "Full Name is required" });
    }
    if (!email) {
        return res.status(400).json({ error: true, message: "Email is required" });
    }
    if (!password) {
        return res.status(400).json({ error: true, message: "Password is required" });
    }

    const isUser = await User.findOne({ email });
    if (isUser) {
        return res.json({ error: true, message: "User already exists" });
    }

    const user = new User({ fullName, email, password });
    await user.save();

    const accessToken = jwt.sign({ user }, process.env.SECRET_KEY, { expiresIn: "36000m" });

    return res.json({
        error: false,
        user,
        accessToken,
        message: "Registration Successful",
    });
});

// Sign in API
app.post("/login", async (req, res) =>{
    const { email, password } = req.body;

     if (!email) {
        return res.status(400).json({ message: "Email is required" });
    }

    if (!password) {
    return res.status(400).json({ message: "Password is required" });
    }

    const userInfo = await User.findOne({ email: email });
    
    if (!userInfo) {
    return res.status(400).json({ message: "User not found" });
    }

    if (userInfo.email == email && userInfo.password == password) {
        const user = { user: userInfo };
        const accessToken = jwt.sign (user, process.env.SECRET_KEY, {
        expiresIn: "36000m",
        });

        return res.json({
        error: false,
        message: "Login Successful",
        email,
        accessToken,
        });
     } else {
        return res.status(400).json({
        error: true,
        message: "Invalid Credentials",
        });
    }
});

// Get User API
app.get("/getusers", authenticateToken, async (req, res) => {
    try {
        const userId = req.user._id; // Extract userId from authenticated user
        const isUser = await User.findOne({ _id: userId });

        if (!isUser) {
            return res.sendStatus(401); // Unauthorized if user not found
        }

        return res.json({
            user: {
                fullName: isUser.fullName,
                email: isUser.email,
                _id: isUser._id,
                createdOn: isUser.createdOn,
            },
            message: "User details retrieved successfully",
        });
    } catch (error) {
        return res.status(500).json({
            error: true,
            message: "Internal Server Error",
        });
    }
});



// Add Note API
app.post("/add-note", authenticateToken, async (req, res) => {
    const { title, content, tags } = req.body; // Extract from req.body

    if (!title) {
        return res.status(400).json({ error: true, message: "Title is required" });
    }

    if (!content) {
        return res.status(400).json({ error: true, message: "Content is required" });
    }

    try {
        const note = new Note({
            title,
            content,
            tags: tags || [], // Default to empty array if tags are not provided
            userId: req.user._id, // Corrected user reference
        });

        await note.save();

        return res.json({
            error: false,
            note,
            message: "Note added successfully",
        });
    } catch (error) {
        return res.status(500).json({
            error: true, 
            message: "Internal Server Error",
            details: error.message
        });
    }
});

//Edit Note API
app.put("/edit-note/:noteId", authenticateToken, async (req, res) => {
    const noteId = req.params.noteId;
    const { title, content, tags, isPinned } = req.body;
    const userId = req.user._id; // Correctly extracting userId

    if (!title && !content && !tags && isPinned === undefined) {
        return res.status(400).json({ error: true, message: "No changes provided" });
    }

    try {
        const note = await Note.findOne({ _id: noteId, userId });

        if (!note) {
            return res.status(404).json({ error: true, message: "Note not found" });
        }

        if (title) note.title = title;
        if (content) note.content = content;
        if (tags) note.tags = tags;
        if (isPinned !== undefined) note.isPinned = isPinned; // Corrected update

        await note.save();

        return res.json({
            error: false,
            note,
            message: "Note updated successfully",
        });
    } catch (error) {
        console.error("Error editing note:", error);
        return res.status(500).json({
            error: true,
            message: "Internal Server Error",
            details: error.message,
        });
    }
});

//Get All Notes API
app.get("/getnotes", authenticateToken, async (req, res) => {

    try {
        const userId = req.user._id;
        const notes = await Note.find({ userId }).sort({ isPinned: -1 });

        return res.json({
            error: false,
            notes,
            message: "All notes retrieved successfully",
        });
    } catch (error) {
        return res.status(500).json({
            error: true,
            message: "Internal Server Error",
        });
    }
});

// Delete Note API
app.delete("/delete-note/:noteId", authenticateToken, async (req, res) => {
    const noteId = req.params.noteId;
    const { _id: userId } = req.user; // Destructure userId from req.user

    try {
        const note = await Note.findOne({ _id: noteId, userId });
        if (!note) {
            return res.status(404).json({ error: true, message: "Note not found" });
        }

        await Note.deleteOne({ _id: noteId, userId });

        return res.json({
            error: false,
            message: "Note deleted successfully",
        });
    } catch (error) {
        return res.status(500).json({
            error: true,
            message: "Internal Server Error",
        });
    }
});

// IsPinned API
app.put("/pinned/:noteId", authenticateToken, async (req, res) => {
    const noteId = req.params.noteId;
    const { isPinned } = req.body;
    const userId = req.user._id; 

  
    try {
        const note = await Note.findOne({ _id: noteId, userId });

        if (!note) {
            return res.status(404).json({ error: true, message: "Note not found" });
        }


        note.isPinned = isPinned; 

        await note.save();

        return res.json({
            error: false,
            note,
            message: "Note updated successfully",
        });
    } catch (error) {
        console.error("Error editing note:", error);
        return res.status(500).json({
            error: true,
            message: "Internal Server Error",
            details: error.message,
        });
    }
});
// Search Notes API
app.get("/search", authenticateToken, async (req, res) => {
    const { query } = req.query;
    const userId = req.user._id;

    if (!query) {
        return res.status(400).json({ error: true, message: "Search query is required" });
    }

    try {
        const matchingNotes = await Note.find({
            userId,
            $or: [
                { title: { $regex: new RegExp(query, "i") } },
                { content: { $regex: new RegExp(query, "i") } },
            ],
        });

        return res.json({
            error: false,
            notes: matchingNotes,
            message: "Notes matching the search query retrieved successfully",
        });
    } catch (error) {
        return res.status(500).json({
            error: true,
            message: "Internal Server Error",
        });
    }
});



// Error Handling Middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ message: "An unexpected error occurred", error: err.message });
});

// Start the Server
const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
    console.log(`Server is running on port: ${PORT}`);
});

export default app;
