# Cyber Security Incident Reporting System
https://incident-reporter-omega.vercel.app/
**Live demo:** https://incident-reporter-omega.vercel.app
**GitHub:** https://github.com/irfanullahniazi31/incident-reporter

A full-stack web application for reporting and tracking cyber security incidents such as phishing, malware and data breaches. Built for CS241 Web Development, Kohat University of Science & Technology (KUST).

## Tech Stack
- Backend: Node.js, Express.js
- Database: PostgreSQL
- Frontend: HTML, CSS, JavaScript (fetch API), Bootstrap

## Features
- Report new incidents with severity and category
- Dashboard with counts and filters by status and severity
- Manage reporters (add, edit, delete)
- Add investigation updates to each incident
- Input validation and proper HTTP status codes

## Database
Tables: `reporters`, `incidents`, `incident_updates`, `affected_assets`.
The full schema is in `schema.sql`.

## Setup
1. Install Node.js and PostgreSQL.
2. Create a database and run `schema.sql` in it.
3. Run `npm install`.
4. Create a `.env` file in the project root:

```
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=your_database
```

5. Start the server with `node server.js`.
6. Open http://localhost:3000

## API Endpoints

### Reporters
- GET /api/reporters
- GET /api/reporters/:id
- POST /api/reporters
- PUT /api/reporters/:id
- DELETE /api/reporters/:id

### Incidents
- GET /api/incidents
- GET /api/incidents/:id
- POST /api/incidents
- PUT /api/incidents/:id
- PATCH /api/incidents/:id/status
- DELETE /api/incidents/:id

### Incident Updates
- GET /api/incidents/:id/updates
- POST /api/incidents/:id/updates
- PUT /api/updates/:id
- DELETE /api/updates/:id

## Status Codes
200 OK, 201 Created, 400 Bad Request, 404 Not Found, 500 Internal Server Error

## Author
Irfan Khan Niazi
