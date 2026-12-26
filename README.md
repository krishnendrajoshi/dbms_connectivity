# RailEase – Railway Ticket Booking System

RailEase is a full-stack Railway Ticket Booking System built as a college Database Management System (DBMS) project. It demonstrates relational database design, SQL joins, constraints, transactions, and REST API integration with a clean web interface.

---

## 1. Project Objectives

- Search available trains between two stations for a given journey date.
- View train schedules, fares, and dynamically calculated seat availability.
- Capture and validate passenger details before booking.
- Book railway tickets inside an atomic MySQL transaction with sequential seat allocation (`S1`, `S2`, ...).
- Generate a unique PNR number for every confirmed booking.
- Retrieve and print digital tickets using a PNR number (without requiring login or registration).
- Cancel active bookings and safely release cancelled seats for future bookings.

---

## 2. Technology Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Backend:** Node.js, Express.js
- **Database:** MySQL 8 (`mysql2` driver with connection pooling and prepared statements)
- **Configuration:** `dotenv` for environment variables, `cors` for cross-origin support

---

## 3. Database Schema (`railease_db`)

The database uses **three core tables**: `passengers`, `trains`, and `tickets`.

### Table 1: `passengers`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `passenger_id` | `INT` | `PRIMARY KEY AUTO_INCREMENT` | Unique passenger identifier |
| `name` | `VARCHAR(100)` | `NOT NULL` | Passenger full name |
| `age` | `INT` | `NOT NULL`, `CHECK (age >= 1 AND age <= 120)` | Passenger age |
| `gender` | `VARCHAR(10)` | `NOT NULL`, `CHECK (gender IN ('Male', 'Female', 'Other'))` | Passenger gender |
| `phone` | `VARCHAR(15)` | `NOT NULL` | Contact phone number |

### Table 2: `trains`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `train_id` | `INT` | `PRIMARY KEY AUTO_INCREMENT` | Unique train identifier |
| `train_number` | `VARCHAR(10)` | `UNIQUE NOT NULL` | Official train number |
| `train_name` | `VARCHAR(100)` | `NOT NULL` | Name of the train |
| `source` | `VARCHAR(100)` | `NOT NULL` | Origin station |
| `destination` | `VARCHAR(100)` | `NOT NULL`, `CHECK (source <> destination)` | Destination station |
| `departure_time` | `TIME` | `NOT NULL` | Scheduled departure time |
| `arrival_time` | `TIME` | `NOT NULL` | Scheduled arrival time |
| `total_seats` | `INT` | `NOT NULL`, `CHECK (total_seats > 0)` | Total seat capacity |
| `fare` | `DECIMAL(10,2)` | `NOT NULL`, `CHECK (fare >= 0)` | Ticket fare in INR |

### Table 3: `tickets`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `ticket_id` | `INT` | `PRIMARY KEY AUTO_INCREMENT` | Unique ticket identifier |
| `pnr` | `VARCHAR(20)` | `UNIQUE NOT NULL` | Generated PNR number (e.g. `RL48291034`) |
| `passenger_id` | `INT` | `NOT NULL`, `FOREIGN KEY -> passengers(passenger_id)` | Linked passenger |
| `train_id` | `INT` | `NOT NULL`, `FOREIGN KEY -> trains(train_id)` | Linked train |
| `journey_date` | `DATE` | `NOT NULL` | Date of travel |
| `seat_number` | `VARCHAR(10)` | `NOT NULL` | Allocated seat (`S1`, `S2`, ...) |
| `booking_status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'CONFIRMED'`, `CHECK (IN ('CONFIRMED', 'CANCELLED'))` | Current ticket status |

---

## 4. DBMS Concepts Used

- **Primary Keys:** `passenger_id`, `train_id`, and `ticket_id` uniquely identify each record in their respective tables.
- **Foreign Keys & Referential Integrity:**
  - `tickets.passenger_id` references `passengers(passenger_id)` (`ON DELETE RESTRICT ON UPDATE CASCADE`).
  - `tickets.train_id` references `trains(train_id)` (`ON DELETE RESTRICT ON UPDATE CASCADE`).
  - Together, `tickets` acts as the associative entity linking `passengers` (1:N) and `trains` (1:N).
- **Indexes:**
  - `idx_trains_route` on `trains(source, destination)` speeds up route searches.
  - `idx_tickets_availability` on `tickets(train_id, journey_date, booking_status)` speeds up seat availability calculations.
- **Joins:**
  - **LEFT JOIN** (`trains` LEFT JOIN `tickets`) in `/api/trains/search` calculates `available_seats = total_seats - COUNT(CONFIRMED tickets)` even when a train has zero bookings on a date.
  - **INNER JOIN** (`tickets` INNER JOIN `passengers` INNER JOIN `trains`) in `/api/tickets/:pnr` fetches complete booking, passenger, and train details in one query.
- **Constraints:** `UNIQUE` on `train_number` and `pnr`; `CHECK` constraints on `age`, `gender`, `total_seats`, `fare`, `source <> destination`, and `booking_status`.
- **Transactions & Concurrency Control:**
  - Booking (`POST /api/tickets/book`) runs inside a MySQL transaction (`beginTransaction` / `commit` / `rollback`) using `SELECT ... FOR UPDATE` row locks on the train and confirmed tickets. This prevents race conditions, duplicate seat assignments, and overbooking.
  - Cancellation (`PUT /api/tickets/:pnr/cancel`) also runs in a transaction with `FOR UPDATE` so a ticket cannot be cancelled twice and its seat is immediately freed for sequential reuse.
- **SQL Injection Prevention:** All database queries use parameterized placeholders (`?`) via `mysql2`.

---

## 5. Project Folder Structure

```text
railease/
├── frontend/
│   ├── index.html          # Home page & train search form
│   ├── search.html         # Train search results page
│   ├── passenger.html      # Passenger details & booking form
│   ├── confirmation.html   # Digital ticket & print view
│   ├── bookings.html       # PNR lookup & ticket cancellation
│   ├── css/
│   │   └── style.css       # Application & print stylesheet
│   └── js/
│       ├── main.js         # Shared utilities & home page logic
│       ├── search.js       # Search results rendering
│       ├── booking.js      # Passenger validation & booking submission
│       └── bookings.js     # PNR lookup & cancellation logic
├── backend/
│   ├── config/
│   │   └── db.js           # MySQL connection pool
│   ├── routes/
│   │   ├── trainRoutes.js
│   │   ├── passengerRoutes.js
│   │   └── ticketRoutes.js
│   └── server.js           # Express server & static file hosting
├── database/
│   └── railease.sql        # Schema, constraints, indexes & 10 sample trains
├── .env.example            # Environment variable template
├── .gitignore
├── package.json
└── README.md
```

---

## 6. Setup and Installation (Windows)

### Step 1: Install Node.js Dependencies
Open a terminal in the project root folder and run:
```powershell
npm install
```
*(Note: If PowerShell blocks `npm` due to execution policy, run `npm.cmd install`.)*

### Step 2: Set Up the MySQL Database
1. Ensure **MySQL 8** is installed and running on your machine.
2. Import `database/railease.sql` using MySQL Workbench or the MySQL CLI:
   ```powershell
   mysql -u root -p < database/railease.sql
   ```
   This creates `railease_db`, all three tables, constraints, indexes, and 10 sample trains.

### Step 3: Configure Environment Variables
1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Open `.env` and enter your local MySQL credentials:
   ```env
   PORT=3000
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=your_mysql_username
   DB_PASSWORD=your_mysql_password
   DB_NAME=railease_db
   ```

### Step 4: Start the Backend Server
```powershell
npm start
```
*(Or `node backend/server.js`)*

### Step 5: Open the Website
Open your browser and visit:
```text
http://localhost:3000
```

---

## 7. API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Verifies server and MySQL database connectivity |
| `GET` | `/api/trains/stations` | Returns distinct source/destination station names |
| `GET` | `/api/trains/search?source=...&destination=...&date=YYYY-MM-DD` | Searches trains and calculates available seats |
| `GET` | `/api/trains/:id?date=YYYY-MM-DD` | Returns single train details and seat availability |
| `GET` | `/api/passengers/:id` | Retrieves passenger details by ID |
| `POST` | `/api/tickets/book` | Books a ticket in a transaction and returns generated PNR |
| `GET` | `/api/tickets/:pnr` | Retrieves full ticket details by PNR |
| `PUT` | `/api/tickets/:pnr/cancel` | Cancels an active booking and frees the seat |

---

## 8. Sample Login-Free Booking Workflow

1. **Home Page (`index.html`):** Enter `Bengaluru` in **From Station**, `Mysuru` in **Destination Station**, pick today's or a future **Journey Date**, and click **Search Trains**.
2. **Search Results (`search.html`):** View matching trains (e.g., *Bengaluru - Mysuru Tippu Express* `#12609`, *Chamundi Express* `#16216`) with live available seats and fares. Click **Book Now**.
3. **Passenger Details (`passenger.html`):** Fill in Full Name, Age, Gender, and 10-digit Phone Number, then click **Confirm Booking**.
4. **Booking Confirmation (`confirmation.html`):** View the generated digital ticket with your PNR (e.g., `RL48291034`), allocated seat (`S1`), and **Print Ticket** button.
5. **My Bookings (`bookings.html`):** Enter your PNR to view the booking at any time. Click **Cancel Ticket** to cancel it and verify that the seat is released back to the train's available seat count.
