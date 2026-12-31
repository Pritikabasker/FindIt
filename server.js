
const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());


const db = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "findit",
    port: 3306,
    ssl: false,
    allowPublicKeyRetrieval: true,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

db.getConnection((err, connection) => {
    if (err) {
        console.log("MySQL connection failed:", err.message);
        return;
    }

    console.log("MySQL Connected!");
    connection.release();
});


app.get("/", (req, res) => {
    res.send("FindIt Backend is Running!");
});

// Add lost/found item
app.post("/api/items", (req, res) => {
    const { type, name, category, description, location } = req.body;

    if (!type || !name || !category || !location) {
        return res.status(400).json({ message: "Please fill required fields" });
    }

    const sql = `INSERT INTO items 
    (type, name, category, description, location, status)
    VALUES (?, ?, ?, ?, ?, 'Available')`;

    db.query(sql, [type, name, category, description || "", location], (err, result) => {
        if (err) {
            return res.status(500).json({ message: err.message });
        }
        res.status(201).json({
            message: "Item added successfully!",
            itemId: result.insertId
        });
    });
});

// Get all items
app.get("/api/items", (req, res) => {
    const sql = "SELECT * FROM items ORDER BY id DESC";

    db.query(sql, (err, results) => {
        if (err) {
            return res.status(500).json({ message: err.message });
        }
        res.json(results);
    });
});

// Search items
app.get("/api/search", (req, res) => {
    const keyword = `%${req.query.q || ""}%`;

    const sql = `SELECT * FROM items 
    WHERE name LIKE ? OR category LIKE ? OR location LIKE ?
    ORDER BY id DESC`;

    db.query(sql, [keyword, keyword, keyword], (err, results) => {
        if (err) {
            return res.status(500).json({ message: err.message });
        }
        res.json(results);
    });
});

// Submit a claim request
app.post("/api/claims", (req, res) => {
    const { item_id, student_name, student_email, message } = req.body;

    if (!item_id || !student_name || !student_email) {
        return res.status(400).json({
            message: "Please fill all required fields"
        });
    }

    const sql = `
        INSERT INTO claims
        (item_id, student_name, student_email, message)
        VALUES (?, ?, ?, ?)
    `;

    db.query(
        sql,
        [item_id, student_name, student_email, message || ""],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    message: err.message
                });
            }

            res.status(201).json({
                message: "Claim request submitted successfully!",
                claimId: result.insertId
            });
        }
    );
});

// View all claim requests
app.get("/api/claims", (req, res) => {
    const sql = `
        SELECT claims.*, items.name AS item_name
        FROM claims
        JOIN items ON claims.item_id = items.id
        ORDER BY claims.id DESC
    `;

    db.query(sql, (err, results) => {
        if (err) {
            return res.status(500).json({
                message: err.message
            });
        }

        res.json(results);
    });
});

// Update item status
app.put("/api/items/:id/status", (req, res) => {
    const { status } = req.body;

    db.query(
        "UPDATE items SET status = ? WHERE id = ?",
        [status, req.params.id],
        (err, result) => {
            if (err) return res.status(500).json({ message: err.message });
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: "Item not found" });
            }
            res.json({ message: "Status updated successfully!" });
        }
    );
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`FindIt server running on port ${PORT}`);
});
