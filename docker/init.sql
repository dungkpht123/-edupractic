-- Runs once, when the database volume is created.
-- The API signs in as edupractic_app, which does not own the tables,
-- so it cannot switch off the trigger that protects audit_logs.
CREATE ROLE edupractic_app LOGIN PASSWORD 'edupractic_app';
CREATE DATABASE edupractic_test;

\connect edupractic
CREATE EXTENSION unaccent;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO edupractic_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO edupractic_app;

\connect edupractic_test
CREATE EXTENSION unaccent;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO edupractic_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO edupractic_app;
