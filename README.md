# Foto Studio

Foto Studio is a photo studio booking application that allows users to book photo sessions online. With various features provided, users can explore photo studios, make bookings, and manage their accounts easily.

## REST API Endpoints

| Endpoint      | HTTP   | Description               |
| ------------- | ------ | ------------------------- |
| /users        | GET    | Get all users             |
| /users/:id    | GET    | Get user by ID            |
| /users        | POST   | Create a new user         |
| /users/:id    | PUT    | Update user by ID         |
| /register     | POST   | Register a new user       |
| /login        | POST   | Log into an account       |
| /categories   | GET    | Get all studio categories |
| /studios      | GET    | Get all photo studios     |
| /studios/:id  | GET    | Get studio details by ID  |
| /bookings     | POST   | Create a new booking      |
| /bookings/:id | GET    | Get booking details by ID |
| /bookings/:id | PUT    | Update booking by ID      |
| /bookings/:id | DELETE | Delete booking by ID      |
| /payments     | POST   | Create a new payment      |
| /payments/:id | PUT    | Update payment by ID      |
