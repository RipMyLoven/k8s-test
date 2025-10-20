const express = require('express');
const { Client } = require('pg');

const app = express();
const port = process.env.APP_PORT || 3000;

const db = new Client({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
});

async function connectToDatabase() {
  let retries = 5;
  while (retries > 0) {
    try {
      await db.connect();
      console.log('Successfully connected to database');
      
      await db.query(`
        CREATE TABLE IF NOT EXISTS students (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      
      const countResult = await db.query('SELECT COUNT(*) FROM students');
      if (parseInt(countResult.rows[0].count) === 0) {
        await db.query("INSERT INTO students (name) VALUES ('Alice'), ('Bob'), ('Charlie')");
        console.log('Added test data to database');
      }
      
      break;
    } catch (err) {
      console.error(`Database connection failed. Retries left: ${retries - 1}`, err.message);
      retries--;
      if (retries === 0) {
        console.error('Failed to connect to database after all retries');
        process.exit(1);
      }
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
}

app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    env: {
      DB_HOST: process.env.DB_HOST,
      DB_PORT: process.env.DB_PORT,
      APP_PORT: process.env.APP_PORT
    }
  });
});

app.get('/data', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM students ORDER BY id');
    res.json({
      message: 'Database connection successful',
      students: result.rows,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Database query error:', err);
    res.status(500).json({ 
      error: 'Database query failed', 
      details: err.message,
      timestamp: new Date().toISOString()
    });
  }
});

app.get('/', (req, res) => {
  res.json({
    message: 'Student App is running!',
    endpoints: ['/health', '/data'],
    timestamp: new Date().toISOString()
  });
});

connectToDatabase().then(() => {
  app.listen(port, () => {
    console.log(`App running on port ${port}`);
  });
});
