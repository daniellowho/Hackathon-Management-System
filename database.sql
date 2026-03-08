-- ============ SCHEMA (3NF/BCNF-friendly) ============

CREATE TABLE EVENT (
  event_id      INT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  description   VARCHAR(500) NOT NULL,
  event_date    DATE NOT NULL,
  event_time    TIME NOT NULL,
  venue         VARCHAR(120) NOT NULL,
  speaker       VARCHAR(120),
  category      VARCHAR(50) NOT NULL,
  capacity      INT NOT NULL CHECK (capacity > 0)
);

CREATE TABLE STUDENT (
  student_id    INT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  roll_number   VARCHAR(30) NOT NULL UNIQUE,
  email         VARCHAR(120) NOT NULL UNIQUE,
  department    VARCHAR(80) NOT NULL
);

-- Unique registration per student per event:
-- enforced by composite PK (event_id, student_id)
CREATE TABLE REGISTRATION (
  event_id            INT NOT NULL,
  student_id          INT NOT NULL,
  registration_time   TIMESTAMP NOT NULL,
  status              VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED',
  PRIMARY KEY (event_id, student_id),
  FOREIGN KEY (event_id) REFERENCES EVENT(event_id),
  FOREIGN KEY (student_id) REFERENCES STUDENT(student_id)
);

-- One feedback per student per event, only if registered:
CREATE TABLE FEEDBACK (
  event_id          INT NOT NULL,
  student_id        INT NOT NULL,
  rating            INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comments          VARCHAR(500),
  would_recommend   BOOLEAN NOT NULL,
  feedback_time     TIMESTAMP NOT NULL,
  PRIMARY KEY (event_id, student_id),
  FOREIGN KEY (event_id, student_id)
    REFERENCES REGISTRATION(event_id, student_id)
);

-- ============ ADMIN ANALYTICS QUERIES ============

-- Total registrations per event
SELECT e.event_id, e.name, COUNT(r.student_id) AS total_registrations
FROM EVENT e
LEFT JOIN REGISTRATION r ON r.event_id = e.event_id
GROUP BY e.event_id, e.name
ORDER BY total_registrations DESC;

-- Average rating + feedback count per event
SELECT e.event_id, e.name,
       AVG(f.rating) AS avg_rating,
       COUNT(f.student_id) AS feedback_count
FROM EVENT e
LEFT JOIN FEEDBACK f ON f.event_id = e.event_id
GROUP BY e.event_id, e.name
ORDER BY avg_rating DESC;

-- Events exceeding capacity
SELECT e.event_id, e.name, e.capacity, COUNT(r.student_id) AS total_registrations
FROM EVENT e
JOIN REGISTRATION r ON r.event_id = e.event_id
GROUP BY e.event_id, e.name, e.capacity
HAVING COUNT(r.student_id) > e.capacity;

-- Students registered but not submitted feedback
SELECT s.student_id, s.name, s.roll_number, e.event_id, e.name AS event_name
FROM REGISTRATION r
JOIN STUDENT s ON s.student_id = r.student_id
JOIN EVENT e ON e.event_id = r.event_id
LEFT JOIN FEEDBACK f
  ON f.event_id = r.event_id AND f.student_id = r.student_id
WHERE f.student_id IS NULL;

-- ============ TRANSACTION (CONCEPTUAL) ============

-- Prevent overbooking: lock event row, check count, then insert
-- (Exact syntax varies by DB engine.)
BEGIN;

-- Lock event record to avoid race conditions
SELECT capacity
FROM EVENT
WHERE event_id = :event_id
FOR UPDATE;

-- Check current registrations
SELECT COUNT(*) AS current_count
FROM REGISTRATION
WHERE event_id = :event_id;

-- If current_count < capacity then:
INSERT INTO REGISTRATION(event_id, student_id, registration_time, status)
VALUES (:event_id, :student_id, CURRENT_TIMESTAMP, 'CONFIRMED');

COMMIT;