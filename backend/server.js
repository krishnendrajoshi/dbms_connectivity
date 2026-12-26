
const path = require('path');
const express = require('express');
const cors = require('cors');

require('dotenv').config({
    path: path.resolve(__dirname, '../.env')
});

const { testConnection } = require('./config/db');

const trainRoutes = require('./routes/trainRoutes');
const passengerRoutes = require('./routes/passengerRoutes');
const ticketRoutes = require('./routes/ticketRoutes');

const app = express();

app.use(cors());
app.use(express.json());

// Static frontend files
const frontendPath = path.resolve(__dirname, '../public');
app.use(express.static(frontendPath));

// Health check
app.get('/api/health', async (req, res) => {
    try {
        await testConnection();
        res.json({
            status: 'ok',
            database: 'connected'
        });
    } catch (error) {
        console.error('Database health check failed:', error.message);
        res.status(500).json({
            status: 'error',
            database: 'disconnected'
        });
    }
});

// API routes
app.use('/api/trains', trainRoutes);
app.use('/api/passengers', passengerRoutes);
app.use('/api/tickets', ticketRoutes);

// Unknown API endpoint
app.use('/api', (req, res) => {
    res.status(404).json({
        error: 'API endpoint not found.'
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);

    if (res.headersSent) {
        return next(err);
    }

    res.status(500).json({
        error: 'An internal server error occurred. Please try again.'
    });
});

// Local development only
if (require.main === module) {
    const PORT = Number(process.env.PORT) || 3000;

    app.listen(PORT, async () => {
        console.log(`RailEase running at http://localhost:${PORT}`);

        try {
            await testConnection();
            console.log('MySQL connected successfully.');
        } catch (error) {
            console.error('MySQL connection failed:', error.message);
        }
    });
}

module.exports = app;
