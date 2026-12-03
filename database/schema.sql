DROP DATABASE IF EXISTS campus_food;
CREATE DATABASE campus_food;
USE campus_food;

CREATE TABLE users (

);

CREATE TABLE dining_locations (

);

-- Which dining location(s) a staff member is assigned to
CREATE TABLE staff_assignments (
  
);

CREATE TABLE menu_items (

);

CREATE TABLE inventory (

);

CREATE TABLE orders (

);

-- Join table between orders and menu items
CREATE TABLE order_items (

);

CREATE TABLE audit_log (

);

-- Helpful indexes
CREATE INDEX idx_orders_user     ON orders(user_id);
CREATE INDEX idx_orders_location ON orders(location_id, status, created_at);



