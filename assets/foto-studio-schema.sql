CREATE TABLE "User" (
  "id" varchar PRIMARY KEY DEFAULT 'uuid()',
  "name" varchar,
  "email" varchar UNIQUE,
  "password" varchar,
  "bookings" booking,
  "created_at" datetime DEFAULT 'now()',
  "updated_at" datetime DEFAULT 'now()'
);

CREATE TABLE "Studio" (
  "id" varchar PRIMARY KEY DEFAULT 'uuid()',
  "name" varchar,
  "description" varchar,
  "images" varchar[],
  "category" varchar,
  "price_per_session" int,
  "opening_hours" varchar,
  "schedules" schedule,
  "created_at" datetime DEFAULT 'now()',
  "updated_at" datetime DEFAULT 'now()'
);

CREATE TABLE "Schedule" (
  "id" varchar PRIMARY KEY DEFAULT 'uuid()',
  "studio_id" varchar,
  "date" datetime,
  "start_time" datetime,
  "end_time" datetime,
  "available" boolean,
  "bookings" booking,
  "created_at" datetime DEFAULT 'now()',
  "updated_at" datetime DEFAULT 'now()'
);

CREATE TABLE "Booking" (
  "id" varchar PRIMARY KEY DEFAULT 'uuid()',
  "schedule_id" varchar,
  "user_id" varchar,
  "name" varchar,
  "email" varchar,
  "phone_number" varchar,
  "number_of_people" int,
  "payment_method" varchar,
  "payment_status" varchar,
  "transfer_code" varchar,
  "payment_reminder" varchar,
  "booking_confirmation" varchar,
  "created_at" datetime DEFAULT 'now()',
  "updated_at" datetime DEFAULT 'now()'
);

CREATE TABLE "PaymentReminder" (
  "id" varchar PRIMARY KEY DEFAULT 'uuid()',
  "booking_id" varchar UNIQUE,
  "sent_at" datetime,
  "created_at" datetime DEFAULT 'now()',
  "updated_at" datetime DEFAULT 'now()'
);

CREATE TABLE "BookingConfirmation" (
  "id" varchar PRIMARY KEY DEFAULT 'uuid()',
  "booking_id" varchar UNIQUE,
  "sent_at" datetime,
  "created_at" datetime DEFAULT 'now()',
  "updated_at" datetime DEFAULT 'now()'
);

ALTER TABLE "User" ADD FOREIGN KEY ("bookings") REFERENCES "Booking" ("user_id");

ALTER TABLE "Studio" ADD FOREIGN KEY ("schedules") REFERENCES "Schedule" ("studio_id");

ALTER TABLE "Schedule" ADD FOREIGN KEY ("studio_id") REFERENCES "Studio" ("id");

ALTER TABLE "Schedule" ADD FOREIGN KEY ("bookings") REFERENCES "Booking" ("schedule_id");

ALTER TABLE "Booking" ADD FOREIGN KEY ("schedule_id") REFERENCES "Schedule" ("id");

ALTER TABLE "Booking" ADD FOREIGN KEY ("user_id") REFERENCES "User" ("id");

ALTER TABLE "Booking" ADD FOREIGN KEY ("payment_reminder") REFERENCES "PaymentReminder" ("id");

ALTER TABLE "Booking" ADD FOREIGN KEY ("booking_confirmation") REFERENCES "BookingConfirmation" ("id");

ALTER TABLE "PaymentReminder" ADD FOREIGN KEY ("booking_id") REFERENCES "Booking" ("id");

ALTER TABLE "BookingConfirmation" ADD FOREIGN KEY ("booking_id") REFERENCES "Booking" ("id");
