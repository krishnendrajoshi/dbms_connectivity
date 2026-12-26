-- RailEase - Railway Ticket Booking System
-- MySQL 8 Database Schema and Sample Data

CREATE DATABASE IF NOT EXISTS railease_db;
USE railease_db;

-- Drop tables in reverse dependency order if re-importing
DROP TABLE IF EXISTS tickets;
DROP TABLE IF EXISTS trains;
DROP TABLE IF EXISTS passengers;

-- ============================================================
-- Table 1: passengers
-- Stores passenger information for each booking.
-- ============================================================
CREATE TABLE passengers (
    passenger_id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    age INT NOT NULL,
    gender VARCHAR(10) NOT NULL,
    phone VARCHAR(15) NOT NULL,
    CONSTRAINT chk_passenger_age CHECK (age >= 1 AND age <= 120),
    CONSTRAINT chk_passenger_gender CHECK (gender IN ('Male', 'Female', 'Other'))
);

-- ============================================================
-- Table 2: trains
-- Stores train master records, routes, timings, capacity, and fare.
-- ============================================================
CREATE TABLE trains (
    train_id INT PRIMARY KEY AUTO_INCREMENT,
    train_number VARCHAR(10) UNIQUE NOT NULL,
    train_name VARCHAR(100) NOT NULL,
    source VARCHAR(100) NOT NULL,
    destination VARCHAR(100) NOT NULL,
    departure_time TIME NOT NULL,
    arrival_time TIME NOT NULL,
    total_seats INT NOT NULL,
    fare DECIMAL(10,2) NOT NULL,
    CONSTRAINT chk_train_seats CHECK (total_seats > 0),
    CONSTRAINT chk_train_fare CHECK (fare >= 0),
    CONSTRAINT chk_train_route CHECK (source <> destination)
);

CREATE INDEX idx_trains_route ON trains (source, destination);

-- ============================================================
-- Table 3: tickets
-- Stores booked and cancelled tickets linking passengers and trains.
-- ============================================================
CREATE TABLE tickets (
    ticket_id INT PRIMARY KEY AUTO_INCREMENT,
    pnr VARCHAR(20) UNIQUE NOT NULL,
    passenger_id INT NOT NULL,
    train_id INT NOT NULL,
    journey_date DATE NOT NULL,
    seat_number VARCHAR(10) NOT NULL,
    booking_status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED',
    CONSTRAINT fk_tickets_passenger
        FOREIGN KEY (passenger_id) REFERENCES passengers(passenger_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_tickets_train
        FOREIGN KEY (train_id) REFERENCES trains(train_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_ticket_status CHECK (booking_status IN ('CONFIRMED', 'CANCELLED'))
);

CREATE INDEX idx_tickets_availability ON tickets (train_id, journey_date, booking_status);

-- ============================================================
-- Sample Data: 10 Realistic Indian Railway Trains
-- ============================================================
INSERT INTO trains (train_number, train_name, source, destination, departure_time, arrival_time, total_seats, fare) VALUES
('12609', 'Bengaluru - Mysuru Tippu Express', 'Bengaluru', 'Mysuru', '06:00:00', '08:30:00', 60, 145.00),
('16216', 'Chamundi Express', 'Bengaluru', 'Mysuru', '18:15:00', '21:00:00', 72, 130.00),
('12028', 'Shatabdi Express', 'Bengaluru', 'Chennai', '06:00:00', '11:00:00', 64, 685.00),
('12608', 'Lalbagh Express', 'Bengaluru', 'Chennai', '06:25:00', '12:15:00', 72, 240.00),
('12786', 'Kacheguda Express', 'Bengaluru', 'Hyderabad', '18:20:00', '05:40:00', 72, 420.00),
('17325', 'Vishwamanava Express', 'Bengaluru', 'Hubballi', '09:00:00', '16:30:00', 60, 310.00),
('20653', 'Belagavi Express', 'Hubballi', 'Belagavi', '07:15:00', '10:05:00', 48, 165.00),
('17301', 'Dharwad Intercity', 'Mysuru', 'Dharwad', '05:45:00', '14:20:00', 60, 355.00),
('12124', 'Deccan Queen Express', 'Pune', 'Mumbai', '07:15:00', '10:25:00', 72, 195.00),
('12951', 'Mumbai Rajdhani Express', 'Mumbai', 'New Delhi', '17:00:00', '08:32:00', 64, 2150.00);
