const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');

const ALLOWED_GENDERS = ['Male', 'Female', 'Other'];

function isPastDate(dateStr) {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;
    return dateStr < todayStr;
}

function validateBookingPayload(body) {
    const trainId = Number(body.train_id);
    const journeyDate = String(body.journey_date || '').trim();
    const name = String(body.name || '').trim();
    const age = Number(body.age);
    const gender = String(body.gender || '').trim();
    const rawPhone = String(body.phone || '').replace(/[\s-]/g, '');

    if (!Number.isInteger(trainId) || trainId <= 0) {
        return { error: 'Valid train selection is required.' };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(journeyDate)) {
        return { error: 'Valid journey date (YYYY-MM-DD) is required.' };
    }
    if (isPastDate(journeyDate)) {
        return { error: 'Journey date cannot be in the past.' };
    }
    if (name.length < 2 || name.length > 100) {
        return { error: 'Passenger name must be between 2 and 100 characters.' };
    }
    if (!Number.isInteger(age) || age < 1 || age > 120) {
        return { error: 'Passenger age must be a whole number between 1 and 120.' };
    }
    if (!ALLOWED_GENDERS.includes(gender)) {
        return { error: 'Gender must be Male, Female, or Other.' };
    }
    if (!/^\d{10,15}$/.test(rawPhone)) {
        return { error: 'Phone number must contain 10 to 15 digits.' };
    }

    return {
        data: {
            trainId,
            journeyDate,
            name,
            age,
            gender,
            phone: rawPhone
        }
    };
}

async function generateUniquePnr(connection) {
    for (let attempt = 0; attempt < 10; attempt++) {
        const randomDigits = Math.floor(10000000 + Math.random() * 90000000);
        const candidate = `RL${randomDigits}`;
        const [existing] = await connection.query(
            'SELECT ticket_id FROM tickets WHERE pnr = ?',
            [candidate]
        );
        if (existing.length === 0) {
            return candidate;
        }
    }
    throw new Error('Failed to generate a unique PNR number.');
}

// POST /api/tickets/book - Book a ticket inside a MySQL transaction
router.post('/book', async (req, res, next) => {
    const validation = validateBookingPayload(req.body);
    if (validation.error) {
        return res.status(400).json({ error: validation.error });
    }

    const { trainId, journeyDate, name, age, gender, phone } = validation.data;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Lock train row to serialize concurrent bookings for this train
        const [trains] = await connection.query(
            `SELECT train_id, train_number, train_name, source, destination,
                    departure_time, arrival_time, total_seats, fare
             FROM trains
             WHERE train_id = ?
             FOR UPDATE`,
            [trainId]
        );

        if (trains.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Selected train was not found.' });
        }

        const train = trains[0];

        // Lock active (CONFIRMED) tickets for this train & date
        const [occupiedRows] = await connection.query(
            `SELECT seat_number
             FROM tickets
             WHERE train_id = ? AND journey_date = ? AND booking_status = 'CONFIRMED'
             FOR UPDATE`,
            [trainId, journeyDate]
        );

        const occupiedSeats = new Set(occupiedRows.map((row) => row.seat_number));

        if (occupiedSeats.size >= train.total_seats) {
            await connection.rollback();
            return res.status(409).json({
                error: 'No seats available on this train for the selected journey date.'
            });
        }

        // Sequential seat allocation (S1, S2, ...) safely reusing cancelled seats
        let assignedSeat = null;
        for (let seatNum = 1; seatNum <= train.total_seats; seatNum++) {
            const candidateSeat = `S${seatNum}`;
            if (!occupiedSeats.has(candidateSeat)) {
                assignedSeat = candidateSeat;
                break;
            }
        }

        if (!assignedSeat) {
            await connection.rollback();
            return res.status(409).json({ error: 'No seats available.' });
        }

        // Insert passenger
        const [passengerResult] = await connection.query(
            'INSERT INTO passengers (name, age, gender, phone) VALUES (?, ?, ?, ?)',
            [name, age, gender, phone]
        );
        const passengerId = passengerResult.insertId;

        // Generate unique PNR and insert ticket
        const pnr = await generateUniquePnr(connection);
        const [ticketResult] = await connection.query(
            `INSERT INTO tickets (pnr, passenger_id, train_id, journey_date, seat_number, booking_status)
             VALUES (?, ?, ?, ?, ?, 'CONFIRMED')`,
            [pnr, passengerId, trainId, journeyDate, assignedSeat]
        );

        await connection.commit();

        res.status(201).json({
            message: 'Ticket booked successfully.',
            ticket: {
                ticket_id: ticketResult.insertId,
                pnr,
                journey_date: journeyDate,
                seat_number: assignedSeat,
                booking_status: 'CONFIRMED',
                passenger: {
                    passenger_id: passengerId,
                    name,
                    age,
                    gender,
                    phone
                },
                train: {
                    train_id: train.train_id,
                    train_number: train.train_number,
                    train_name: train.train_name,
                    source: train.source,
                    destination: train.destination,
                    departure_time: train.departure_time,
                    arrival_time: train.arrival_time,
                    fare: train.fare
                }
            }
        });
    } catch (error) {
        await connection.rollback();
        next(error);
    } finally {
        connection.release();
    }
});

// GET /api/tickets/:pnr - Retrieve booking details by PNR
router.get('/:pnr', async (req, res, next) => {
    try {
        const pnr = String(req.params.pnr || '').trim().toUpperCase();
        if (!pnr) {
            return res.status(400).json({ error: 'PNR number is required.' });
        }

        const [rows] = await pool.query(
            `SELECT
                tk.ticket_id,
                tk.pnr,
                tk.journey_date,
                tk.seat_number,
                tk.booking_status,
                p.passenger_id,
                p.name AS passenger_name,
                p.age AS passenger_age,
                p.gender AS passenger_gender,
                p.phone AS passenger_phone,
                tr.train_id,
                tr.train_number,
                tr.train_name,
                tr.source,
                tr.destination,
                tr.departure_time,
                tr.arrival_time,
                tr.fare
            FROM tickets tk
            INNER JOIN passengers p ON tk.passenger_id = p.passenger_id
            INNER JOIN trains tr ON tk.train_id = tr.train_id
            WHERE tk.pnr = ?`,
            [pnr]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: `No booking found for PNR ${pnr}.` });
        }

        const row = rows[0];
        res.json({
            ticket: {
                ticket_id: row.ticket_id,
                pnr: row.pnr,
                journey_date: row.journey_date,
                seat_number: row.seat_number,
                booking_status: row.booking_status,
                passenger: {
                    passenger_id: row.passenger_id,
                    name: row.passenger_name,
                    age: row.passenger_age,
                    gender: row.passenger_gender,
                    phone: row.passenger_phone
                },
                train: {
                    train_id: row.train_id,
                    train_number: row.train_number,
                    train_name: row.train_name,
                    source: row.source,
                    destination: row.destination,
                    departure_time: row.departure_time,
                    arrival_time: row.arrival_time,
                    fare: row.fare
                }
            }
        });
    } catch (error) {
        next(error);
    }
});

// PUT /api/tickets/:pnr/cancel - Cancel an existing confirmed booking
router.put('/:pnr/cancel', async (req, res, next) => {
    const pnr = String(req.params.pnr || '').trim().toUpperCase();
    if (!pnr) {
        return res.status(400).json({ error: 'PNR number is required.' });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.query(
            'SELECT ticket_id, pnr, booking_status FROM tickets WHERE pnr = ? FOR UPDATE',
            [pnr]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: `No booking found for PNR ${pnr}.` });
        }

        const ticket = rows[0];
        if (ticket.booking_status === 'CANCELLED') {
            await connection.rollback();
            return res.status(400).json({ error: `Ticket ${pnr} is already cancelled.` });
        }

        await connection.query(
            "UPDATE tickets SET booking_status = 'CANCELLED' WHERE ticket_id = ?",
            [ticket.ticket_id]
        );

        await connection.commit();

        res.json({
            message: `Ticket ${pnr} has been cancelled successfully.`,
            pnr,
            booking_status: 'CANCELLED'
        });
    } catch (error) {
        await connection.rollback();
        next(error);
    } finally {
        connection.release();
    }
});

module.exports = router;
