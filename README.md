# Photo Studio Booking Application

Welcome to the Photo Studio Booking Application, a platform for booking photo sessions online. This application offers a range of features for users to explore studios, manage bookings, and handle account-related activities seamlessly.

## Key Features

- **User Account Management**:

  - Users can register, log in, and manage their profiles.
  - Each user has a unique profile with details such as username, email, and phone number.

- **Studio Category and Studio Management**:

  - Studios are categorized into types like Small Studio, Medium Studio, and Large Studio.
  - Each category has different session durations, such as: Small Studio (15 minutes), Medium Studio (25 minutes), Large Studio (45 minutes).
  - Each studio includes details like description, price per session, and opening hours.

- **Studio Booking**:

  - Users can browse studio schedules, select a studio category, date, and time, and make a booking.
  - The system enforces logical booking intervals, including breaks between sessions based on studio category.

- **Voucher System**:

  - Users can apply discount vouchers to their bookings. Vouchers come with unique codes, discount values, and expiration dates.

- **Payment Management**:

  - Supports various payment methods via Xendit integration, including bank transfers, virtual accounts, credit/debit cards, and e-wallets.
  - Users can monitor payment statuses such as pending, completed, or failed.
  - Automatic payment reminders are sent for pending payments.

- **Booking Confirmation and Reminder**:

  - Confirmation emails are sent for bookings.
  - Automated payment reminders are sent for pending payments.

- **Booking Management**:

  - Users can view and manage their booking details, check the status of their bookings, and view invoices.

- **Schedules and Availability**:
  - Each studio has a schedule that tracks availability and manages bookings.
  - The system handles multiple schedules per studio to accommodate various booking sessions, with appropriate breaks as per the studio category.

## Database Design ERD

![ERD](./assets/foto-studio-erd.svg)

## Technologies Used

- **Prisma ORM**: For database operations.
- **PostgreSQL**: Database provider.
- **Express.js**: Backend API.
- **React.js**: Frontend UI.
- **Nodemailer**: Email notifications.
- **TypeScript**: For type safety and better development experience.

## Prisma Schema Overview

The database schema includes:

- **User**: Manages user details and bookings.
- **Profile**: Stores user-specific details, linked to each user.
- **StudioCategory**: Defines categories for studios, including session durations.
- **Studio**: Stores information about individual studios, linked to their categories.
- **Schedule**: Tracks studio availability and manages booking schedules.
- **Voucher**: Manages discount vouchers.
- **Booking**: Handles booking details, including user information, selected schedules, payment status, and associated vouchers.
- **PaymentReminder**: Sends reminders for pending payments.
- **BookingConfirmation**: Manages the confirmation status of bookings.

## Setup and Installation

1. Clone the repository.
2. Install dependencies: `npm install` or `yarn install`.
3. Configure your `.env` file with `DATABASE_URL`.
4. Generate Prisma Client: `npm run generate` or `yarn generate`.
5. Run Prisma migrations to set up the database schema: `npx prisma migrate dev`.
6. Start the application with: `npm start` or `yarn start`.
