const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./tracker.db', (err) => {
    if (err) { 
        console.error(err.message); 
        throw err; 
    } else {
        console.log('Connected to the final SQLite database.');
        db.serialize(() => {
            // Personal Finance Tables
            db.run(`CREATE TABLE IF NOT EXISTS transactions (id INTEGER PRIMARY KEY, description TEXT, amount REAL, category TEXT, date TEXT)`);
            db.run(`CREATE TABLE IF NOT EXISTS budgets (category TEXT PRIMARY KEY, limit_amount REAL)`);

            // Group Expense Management Tables
            db.run(`CREATE TABLE IF NOT EXISTS groups (id INTEGER PRIMARY KEY, name TEXT)`);
            db.run(`CREATE TABLE IF NOT EXISTS group_members (id INTEGER PRIMARY KEY, group_id INTEGER, name TEXT, UNIQUE(group_id, name), FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE)`);
            db.run(`CREATE TABLE IF NOT EXISTS group_expenses (id INTEGER PRIMARY KEY, group_id INTEGER, description TEXT, amount REAL, paid_by TEXT, date TEXT, FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE)`);
            
            // Seed Data for a better first-time experience
            // 'INSERT OR IGNORE' prevents errors if the data already exists
            const insertTx = 'INSERT OR IGNORE INTO transactions (id, description, amount, category, date) VALUES (?,?,?,?,?)';
            db.run(insertTx, [1, "Monthly Salary", 100000, "Salary", "2024-09-01"]);
            db.run(insertTx, [2, "New Laptop", -85000, "Shopping", "2024-09-02"]);
            db.run(insertTx, [3, "Groceries", -7500, "Food", "2024-09-03"]);
            db.run(insertTx, [4, "Petrol", -3000, "Transport", "2024-09-05"]);
            db.run(insertTx, [5, "August Rent", -25000, "Bills", "2024-08-10"]);
        });
    }
});

module.exports = db;