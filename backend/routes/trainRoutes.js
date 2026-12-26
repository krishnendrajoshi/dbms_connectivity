const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');

// GET /api/trains/stations - Retrieve distinct station names for search dropdowns/autocomplete
router.get('/stations', async (req, res, next) => {
    try {
        const [rows] = await pool.query(
            `SELECT DISTINCT station FROM (
                SELECT source AS station FROM trains
                UNION
                SELECT destination AS station FROM trains
            ) AS all_stations
            ORDER BY station ASC`
        );
        const stations = rows.map((row) => row.station);
        res.json({ stations });
    } catch (error) {
        next(error);
    }
});

// GET /api/trains/search?source=...&destination=...&date=...
router.get('/search', async (req, res, next) => {
    try {
        const source = (req.query.source || '').trim();
        const destination = (req.query.destination || '').trim();
        const date = (req.query.date || '').trim();

        if (!source || !destination || !date) {
            return res.status(400).json({
                error: 'Source station, destination station, and journey date are required.'
            });
        }

        if (source.toLowerCase() === destination.toLowerCase()) {
            return res.status(400).json({
                error: 'Source and destination stations cannot be the same.'
            });
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({
                error: 'Invalid journey date format. Expected YYYY-MM-DD.'
            });
        }

        const [trains] = await pool.query(
            `SELECT
                t.train_id,
                t.train_number,
                t.train_name,
                t.source,
                t.destination,
                t.departure_time,
                t.arrival_time,
                t.total_seats,
                t.fare,
                COUNT(tk.ticket_id) AS booked_seats,
                (t.total_seats - COUNT(tk.ticket_id)) AS available_seats
            FROM trains t
            LEFT JOIN tickets tk
                ON t.train_id = tk.train_id
                AND tk.journey_date = ?
                AND tk.booking_status = 'CONFIRMED'
            WHERE LOWER(TRIM(t.source)) = LOWER(TRIM(?))
              AND LOWER(TRIM(t.destination)) = LOWER(TRIM(?))
            GROUP BY t.train_id
            ORDER BY t.departure_time ASC`,
            [date, source, destination]
        );

        res.json({
            source,
            destination,
            date,
            count: trains.length,
            trains
        });
    } catch (error) {
        next(error);
    }
});

// GET /api/trains/:id?date=YYYY-MM-DD - Retrieve single train details & seat availability
router.get('/:id', async (req, res, next) => {
    try {
        const trainId = Number(req.params.id);
        const date = (req.query.date || '').trim();

        if (!Number.isInteger(trainId) || trainId <= 0) {
            return res.status(400).json({ error: 'Invalid train ID.' });
        }

        if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({ error: 'Invalid journey date format. Expected YYYY-MM-DD.' });
        }

        const query = date
            ? `SELECT
                    t.train_id,
                    t.train_number,
                    t.train_name,
                    t.source,
                    t.destination,
                    t.departure_time,
                    t.arrival_time,
                    t.total_seats,
                    t.fare,
                    (t.total_seats - COUNT(tk.ticket_id)) AS available_seats
                FROM trains t
                LEFT JOIN tickets tk
                    ON t.train_id = tk.train_id
                    AND tk.journey_date = ?
                    AND tk.booking_status = 'CONFIRMED'
                WHERE t.train_id = ?
                GROUP BY t.train_id`
            : `SELECT
                    train_id,
                    train_number,
                    train_name,
                    source,
                    destination,
                    departure_time,
                    arrival_time,
                    total_seats,
                    fare,
                    total_seats AS available_seats
                FROM trains
                WHERE train_id = ?`;

        const params = date ? [date, trainId] : [trainId];
        const [rows] = await pool.query(query, params);

        if (rows.length === 0) {
            return res.status(404).json({ error: 'Train not found.' });
        }

        res.json({ train: rows[0] });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
