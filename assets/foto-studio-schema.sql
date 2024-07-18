CREATE TYPE "PaymentMethod" AS ENUM (
  'transfer_bank'
);

CREATE TYPE "PaymentStatus" AS ENUM (
  'pending',
  'completed',
  'failed'
);

CREATE TABLE "User" (
  "id" String PRIMARY KEY DEFAULT (uuid()),
  "name" String,
  "email" String UNIQUE,
  "password" String,
  "createdAt" DateTime DEFAULT (now()),
  "updatedAt" DateTime DEFAULT (now())
);

CREATE TABLE "StudioCategory" (
  "id" String PRIMARY KEY DEFAULT (uuid()),
  "name" String,
  "slug" String UNIQUE,
  "createdAt" DateTime DEFAULT (now()),
  "updatedAt" DateTime DEFAULT (now())
);

CREATE TABLE "Studio" (
  "id" String PRIMARY KEY DEFAULT (uuid()),
  "name" String,
  "description" String,
  "images" String[],
  "categoryId" String,
  "pricePerSession" Int,
  "openingHours" String,
  "createdAt" DateTime DEFAULT (now()),
  "updatedAt" DateTime DEFAULT (now())
);

CREATE TABLE "Schedule" (
  "id" String PRIMARY KEY DEFAULT (uuid()),
  "studioId" String,
  "available" Boolean,
  "createdAt" DateTime DEFAULT (now()),
  "updatedAt" DateTime DEFAULT (now())
);

CREATE TABLE "Booking" (
  "id" String PRIMARY KEY DEFAULT (uuid()),
  "scheduleId" String,
  "userId" String,
  "name" String,
  "email" String,
  "phoneNumber" String,
  "numberOfPeople" Int,
  "date" DateTime,
  "theme" String,
  "paymentMethod" String,
  "paymentStatus" String,
  "paymentProof" String,
  "createdAt" DateTime DEFAULT (now()),
  "updatedAt" DateTime DEFAULT (now())
);

CREATE TABLE "PaymentReminder" (
  "id" String PRIMARY KEY DEFAULT (uuid()),
  "bookingId" String UNIQUE,
  "sentAt" DateTime,
  "createdAt" DateTime DEFAULT (now()),
  "updatedAt" DateTime DEFAULT (now())
);

CREATE TABLE "BookingConfirmation" (
  "id" String PRIMARY KEY DEFAULT (uuid()),
  "bookingId" String UNIQUE,
  "sentAt" DateTime,
  "createdAt" DateTime DEFAULT (now()),
  "updatedAt" DateTime DEFAULT (now())
);

ALTER TABLE "Schedule" ADD FOREIGN KEY ("studioId") REFERENCES "Studio" ("id");

ALTER TABLE "Booking" ADD FOREIGN KEY ("scheduleId") REFERENCES "Schedule" ("id");

ALTER TABLE "Booking" ADD FOREIGN KEY ("userId") REFERENCES "User" ("id");

ALTER TABLE "PaymentReminder" ADD FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id");

ALTER TABLE "BookingConfirmation" ADD FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id");

ALTER TABLE "Studio" ADD FOREIGN KEY ("categoryId") REFERENCES "StudioCategory" ("id");
