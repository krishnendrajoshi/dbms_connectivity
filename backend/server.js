const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { testConnection } = require('./config/db');
const trainRoutes = require('./routes/trainRoutes');
const passengerRoutes = require('./routes/passengerRoutes');
const ticketRoutes = require('./routes/ticketRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());

// Serve static frontend files
const frontendPath = path.resolve(__dirname, '../frontend');
app.use(express.static(frontendPath));

// Health check endpoint
app.get('/api/health', async (req, res) => {
    try {
        await testConnection();
        res.json({ status: 'ok', database: 'connected' });
    } catch (error) {
        res.status(500).json({
            status: 'error',
            database: 'disconnected',
            message: error.message
        });
    }
});

// API Routes
app.use('/api/trains', trainRoutes);
app.use('/api/passengers', passengerRoutes);
app.use('/api/tickets', ticketRoutes);

// 404 handler for unknown API routes
app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({
        error: 'An internal server error occurred. Please try again.'
    });
});

app.listen(PORT, async () => {
    console.log(`RailEase server running at http://localhost:${PORT}`);
    try {
        await testConnection();
        console.log('Connected to MySQL database successfully.');
    } catch (error) {
        console.error('Warning: Could not connect to MySQL on startup:', error.message);
        console.error('Please verify .env credentials and ensure MySQL 8 is running.');
    }
});
