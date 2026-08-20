# Hospital Management System (HMS) - Product Requirements Document

## Project Overview

### Project Name

Hospital Management System (HMS)

### Project Type

Web Application

### Purpose

Build a modern Hospital Management System that allows hospital staff to manage patients, appointments, medical records, prescriptions, reports, and billing from a single administration dashboard.

The application should be secure, responsive, easy to use, and suitable for small to medium-sized hospitals and clinics.

---

# Technology Stack

## Frontend

* React
* HTML5
* CSS3
* JavaScript

## Backend

* Python
* FastAPI

## Database

* Supabase (PostgreSQL)

## Authentication

* Supabase Auth

## Hosting

* Hostinger VPS

## Version Control

* GitHub

---

# User Roles

## Administration

The system will have only one administration login.

No separate Doctor, Receptionist, or Admin roles are required.

All hospital staff will access the same dashboard and have access to all system features.

## Patient

Patients can access a limited portal to view their own information.

---

# Authentication Module

## Administration Authentication

### Features

* Login
* Logout
* Forgot Password
* Password Reset

### Fields

* Email
* Password

---

# Dashboard Module

## Dashboard Statistics

Display:

* Total Patients
* Today's Appointments
* Monthly Revenue
* Pending Payments
* Recent Activities

---

# Patient Management Module

## Features

* Add Patient
* Edit Patient
* Delete Patient
* Search Patient
* View Patient Profile

## Patient Fields

* Patient ID
* Full Name
* Date of Birth
* Gender
* Blood Group
* Mobile Number
* Email
* Address
* Emergency Contact Name
* Emergency Contact Number
* Registration Date

---

# Appointment Management Module

## Features

* Create Appointment
* Edit Appointment
* Cancel Appointment
* Search Appointment
* View Appointment History

## Appointment Fields

* Appointment ID
* Patient ID
* Appointment Date
* Appointment Time
* Purpose
* Notes
* Status

## Appointment Status

* Scheduled
* Completed
* Cancelled

---

# Medical Records Module

## Features

* Create Medical Record
* Update Medical Record
* View Medical History

## Medical Record Fields

* Record ID
* Patient ID
* Diagnosis
* Symptoms
* Treatment Notes
* Follow-up Notes
* Created Date

---

# Prescription Module

## Features

* Create Prescription
* Edit Prescription
* Print Prescription
* Download Prescription PDF

## Prescription Fields

* Prescription ID
* Patient ID
* Medicines
* Dosage
* Instructions
* Created Date

---

# Reports Module

## Features

* Upload Reports
* View Reports
* Download Reports
* Delete Reports

## Supported File Types

* PDF
* JPG
* PNG

## Report Fields

* Report ID
* Patient ID
* Report Name
* File URL
* Upload Date

---

# Billing Module

## Features

* Create Invoice
* Edit Invoice
* Record Payment
* Print Invoice
* Download Invoice PDF

## Invoice Fields

* Invoice ID
* Patient ID
* Amount
* Payment Method
* Payment Status
* Invoice Date

## Payment Methods

* Cash
* UPI
* Card
* Bank Transfer

## Payment Status

* Paid
* Unpaid
* Partial

---

# Notification Module

## Features

* Appointment Reminder
* Payment Reminder

## Delivery Method

* Email

---

# Patient Portal

## Features

Patients should be able to:

* Login
* View Appointments
* View Medical Records
* View Prescriptions
* View Reports
* View Invoices
* Download Documents

---

# Database Tables

The database must contain the following tables:

1. users
2. patients
3. appointments
4. medical_records
5. prescriptions
6. reports
7. invoices
8. payments
9. notifications

---

# Security Requirements

## Authentication

* Secure Login
* Password Encryption
* Session Management

## Application Security

* HTTPS
* Protected API Routes
* Input Validation
* SQL Injection Protection

## Database Security

* Supabase Row Level Security
* Database Backups

---

# Performance Requirements

* Fast page loading
* Responsive UI
* Mobile-friendly design
* Efficient database queries

---

# UI Requirements

## Design Style

Modern Healthcare Dashboard

### Characteristics

* Clean
* Minimal
* Professional
* Responsive
* Easy Navigation

### Primary Pages

* Login Page
* Dashboard
* Patients
* Appointments
* Medical Records
* Prescriptions
* Reports
* Billing
* Settings

---

# Project Success Criteria

The application is considered complete when users can:

1. Login securely.
2. Manage patients.
3. Schedule appointments.
4. Store medical records.
5. Create prescriptions.
6. Upload reports.
7. Generate invoices.
8. Record payments.
9. Send reminders.
10. Access all features from a single administration dashboard.

---

# Out of Scope

The following features are intentionally excluded:

* Multi-hospital support
* Doctor-specific dashboards
* Receptionist-specific dashboards
* Telemedicine
* Video consultations
* AI diagnosis
* Pharmacy management
* Laboratory management
* Insurance integration
* Mobile applications

---

# Development Order

Phase 1:

* Project Setup
* Authentication
* Database Setup

Phase 2:

* Dashboard
* Patient Management

Phase 3:

* Appointment Management

Phase 4:

* Medical Records
* Prescriptions

Phase 5:

* Reports

Phase 6:

* Billing

Phase 7:

* Testing
* Deployment

---

# Final Architecture

Frontend:
React

Backend:
FastAPI (Python)

Database:
Supabase PostgreSQL

Authentication:
Supabase Auth

Hosting:
Hostinger VPS

Version Control:
GitHub
