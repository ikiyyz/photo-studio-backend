# Photo Studio Booking Application

Welcome to the Photo Studio Booking Application, where users can conveniently book photo sessions online. This application provides various features that allow users to explore different photo studios, make bookings, and manage their accounts seamlessly.

## Key Features

- **User Account Management**: Users can register, log in to their accounts, and manage their personal information.
- **Studio Search and Selection**: Users can search for studios based on categories (studio for two, studio for four, large studio) and select their preferred studio.
- **Studio Booking**: Users can choose the date, time, and specific studio for their photo session.
- **Payment**: The system supports bank transfer as a payment method to facilitate transactions.
- **Booking Confirmation and Reminder**: Users receive booking confirmation and payment reminders via email.
- **Booking Management**: Users can view and manage their booking statuses.

## Database Design Schema

![ERD](./assets/foto-studio-erd.svg)

## User Journey:

1. **Accessing the Website**

   - Visitors access the photo studio booking website.
   - The homepage displays information about photo studios, studio categories, and prices.

2. **Registration**

   - Visitors click on the "Sign Up" button to create a new account.
   - They fill out the registration form with details such as name, email, and password.
   - Visitors click "Sign Up" to complete the registration process.

3. **Login**

   - Visitors click on the "Login" button to access their accounts.
   - They enter their email address and password.
   - Visitors click "Login" to enter their accounts.

4. **Selecting Studio Category**

   - Users select the studio category they are interested in (studio for two, studio for four, or large studio).
   - They view the list of available studios in that category.

5. **Choosing a Studio**

   - Users choose the studio they want to book.
   - They view information about the studio, including studio photos, prices, and operating hours.

6. **Selecting Date and Time**

   - Users select the date and time for their photo session.
   - They check the availability of the studio at that date and time.

7. **Filling Booking Form**

   - Users fill out the booking form with details such as name, email, phone number, and number of people to be photographed.
   - They select the payment method (bank transfer).

8. **Making Payment**

   - Users receive information about the destination bank account for transferring payment.
   - They transfer the payment to the designated bank account.
   - Users confirm the payment by entering the transfer code on the website.

9. **Receiving Booking Confirmation**

   - Users receive a booking confirmation email containing details about the date, time, and booked studio.
   - They also receive a payment reminder email if the payment has not been completed.

10. **Visiting the Photo Studio**
    - Users arrive at the photo studio on the scheduled date and time.
    - They present the booking confirmation email to the studio staff.
    - Users proceed with their photo session.
