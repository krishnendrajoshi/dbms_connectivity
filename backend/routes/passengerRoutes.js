const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');

// GET /api/passengers/:id - Retrieve a passenger record by ID
router.get('/:id', async (req, res, next) => {
    try {
        const passengerId = Number(req.params.id);
        if (!Number.isInteger(passengerId) || passengerId <= 0) {
            return res.status(400).json({ error: 'Invalid passenger ID.' });
        }

        const [rows] = await pool.query(
            'SELECT passenger_id, name, age, gender, phone FROM passengers WHERE passenger_id = ?',
            [passengerId]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: 'Passenger not found.' });
        }

        res.json({ passenger: rows[0] });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
