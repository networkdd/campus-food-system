-- Campus Food System: schema (MySQL 8+)
DROP DATABASE IF EXISTS campus_food;
CREATE DATABASE campus_food;
USE campus_food;

CREATE TABLE users (
  user_id        INT AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(255) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  role           ENUM('student','dining_staff','admin') NOT NULL,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE dining_locations (
  location_id    INT AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  building       VARCHAR(100) NOT NULL,
  opening_time   TIME NOT NULL,
  closing_time   TIME NOT NULL
);

-- Which dining location(s) a staff member is assigned to
CREATE TABLE staff_assignments (
  user_id        INT NOT NULL,
  location_id    INT NOT NULL,
  PRIMARY KEY (user_id, location_id),
  FOREIGN KEY (user_id) REFERENCES users(user_id),
  FOREIGN KEY (location_id) REFERENCES dining_locations(location_id)
);

CREATE TABLE menu_items (
  item_id        INT AUTO_INCREMENT PRIMARY KEY,
  location_id    INT NOT NULL,
  name           VARCHAR(100) NOT NULL,
  category       VARCHAR(50),
  price          DECIMAL(8,2) NOT NULL CHECK (price >= 0),
  is_available   BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (location_id, name),
  FOREIGN KEY (location_id) REFERENCES dining_locations(location_id)
);

CREATE TABLE inventory (
  item_id        INT PRIMARY KEY,
  quantity       INT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  low_stock_threshold INT NOT NULL DEFAULT 5,
  FOREIGN KEY (item_id) REFERENCES menu_items(item_id)
);

CREATE TABLE orders (
  order_id       INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT NOT NULL,
  location_id    INT NOT NULL,
  status         ENUM('Placed','Preparing','Ready','Completed','Canceled') NOT NULL DEFAULT 'Placed',
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id),
  FOREIGN KEY (location_id) REFERENCES dining_locations(location_id)
);

-- Join table between orders and menu items
CREATE TABLE order_items (
  order_id            INT NOT NULL,
  item_id             INT NOT NULL,
  quantity            INT NOT NULL CHECK (quantity > 0),
  price_at_purchase   DECIMAL(8,2) NOT NULL CHECK (price_at_purchase >= 0),
  customization_note  VARCHAR(255),
  PRIMARY KEY (order_id, item_id),
  FOREIGN KEY (order_id) REFERENCES orders(order_id),
  FOREIGN KEY (item_id) REFERENCES menu_items(item_id)
);

CREATE TABLE audit_log (
  log_id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  changed_by     INT NOT NULL,
  action_type    ENUM('price_change','order_cancel','inventory_adjust','role_change') NOT NULL,
  table_name     VARCHAR(50) NOT NULL,
  record_id      INT NOT NULL,
  old_value      VARCHAR(255),
  new_value      VARCHAR(255),
  changed_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (changed_by) REFERENCES users(user_id)
);

-- Helpful indexes
CREATE INDEX idx_orders_user     ON orders(user_id);
CREATE INDEX idx_orders_location ON orders(location_id, status, created_at);

DELIMITER //

-- Audit log is insert-only: nobody (including admins) can edit or delete entries
CREATE TRIGGER audit_log_no_update BEFORE UPDATE ON audit_log
FOR EACH ROW BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_log is insert-only';
END//

CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log
FOR EACH ROW BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_log is insert-only';
END//

-- When inventory reaches zero, mark the item unavailable
CREATE TRIGGER inventory_auto_unavailable AFTER UPDATE ON inventory
FOR EACH ROW BEGIN
  IF NEW.quantity = 0 THEN
    UPDATE menu_items SET is_available = FALSE WHERE item_id = NEW.item_id;
  END IF;
END//

DELIMITER ;

-- TODO: enforce in the API/stored procedures:
--  * order status flow Placed -> Preparing -> Ready -> Completed (Canceled only from Placed/Preparing)
--  * students can cancel only while status = 'Placed'
--  * all items in an order come from the order's location
--  * order placement + inventory decrement in ONE transaction (use SELECT ... FOR UPDATE)
--  * write audit_log rows on price change, cancellation, inventory adjustment, role change
