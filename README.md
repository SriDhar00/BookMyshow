# Book My Show - Seat Booking Application

A full-stack seat booking application with real-time seat availability, hold functionality, and booking confirmation.

## Features

- 🎬 Create shows with 30 seats
- 🪑 Real-time seat availability tracking
- ⏱️ Seat hold with expiration (5 minutes)
- 💳 Mock payment confirmation
- 🔄 Multi-user concurrent booking support
- 📊 Seat snapshot with detailed information

## Tech Stack

### Frontend
- React 19
- Vite
- Axios

### Backend
- Node.js
- Express.js
- MongoDB with Mongoose
- MongoDB Compass (Database: BookMyShow)

## Setup Instructions

### Prerequisites
- Node.js (v16 or higher)
- MongoDB installed and running
- MongoDB Compass (optional, for database visualization)

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Make sure MongoDB is running on `localhost:27017`

4. Start the backend server:
```bash
npm start
```

Or for development with auto-reload:
```bash
npm run dev
```

The backend will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to the project root:
```bash
cd ..
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## Database

The application uses MongoDB with the database name **BookMyShow**. 

Collections:
- `shows` - Stores show information
- `seats` - Stores seat availability and status
- `bookings` - Stores booking transactions

## Usage

1. **Seed Show**: Click "Seed Show + 30 Seats" to create a new show with 30 seats (A1-A30)
2. **Select Seat**: Choose a seat from the dropdown
3. **Enter Name**: Enter your name
4. **Hold Seat**: Click "Checkout (Hold Seat)" to hold a seat for 5 minutes
5. **Confirm Booking**: Click "Confirm (mock payment)" to finalize the booking
6. **Cancel Hold**: Click "Cancel Hold" to release a held seat
7. **Refresh**: Click "Refresh Seats" to update the seat grid

## API Endpoints

- `POST /api/seats/seed` - Create a new show with 30 seats
- `GET /api/seats?showId=<showId>` - Get all seats for a show
- `GET /api/seats/snapshot?showId=<showId>&seatId=<seatId>` - Get seat snapshot
- `POST /api/seats/hold` - Hold a seat (body: { showId, seatId, name })
- `POST /api/seats/confirm` - Confirm a booking (body: { bookingId })
- `POST /api/seats/cancel` - Cancel a hold (body: { showId, seatId })

## Notes

- Seats are held for 5 minutes before automatically expiring
- Multiple users can hold different seats concurrently
- Once a seat is booked, it cannot be held or booked again
- The seat snapshot shows real-time seat information in JSON format
