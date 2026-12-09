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

CREATE TRIGGER menu_item_price_change AFTER UPDATE ON menu_items
FOR EACH ROW BEGIN
  IF NOT (OLD.price <=> NEW.price) THEN
    INSERT INTO audit_log (changed_by, action_type, table_name, record_id, old_value, new_value)
    VALUES (@app_user_id, 'price_change', 'menu_items', NEW.item_id, OLD.price, NEW.price);
  END IF;
END//

CREATE TRIGGER user_role_change AFTER UPDATE ON users
FOR EACH ROW BEGIN
  IF NOT (OLD.role <=> NEW.role) THEN
    INSERT INTO audit_log (changed_by, action_type, table_name, record_id, old_value, new_value)
    VALUES (@app_user_id, 'role_change', 'users', NEW.user_id, OLD.role, NEW.role);
  END IF;
END//

CREATE TRIGGER inventory_adjustment AFTER UPDATE ON inventory
FOR EACH ROW BEGIN
  IF NOT (OLD.quantity <=> NEW.quantity) THEN
    INSERT INTO audit_log (changed_by, action_type, table_name, record_id, old_value, new_value)
    VALUES (@app_user_id, 'inventory_adjust', 'inventory', NEW.item_id, OLD.quantity, NEW.quantity);
  END IF;
END//

CREATE TRIGGER order_cancellation AFTER UPDATE ON orders
FOR EACH ROW BEGIN
  IF NOT (OLD.status <=> NEW.status) AND NEW.status = 'Canceled' THEN
    INSERT INTO audit_log (changed_by, action_type, table_name, record_id, old_value, new_value)
    VALUES (@app_user_id, 'order_cancel', 'orders', NEW.order_id, OLD.status, NEW.status);
  END IF;
END//

CREATE TRIGGER order_status_flow BEFORE UPDATE ON orders
FOR EACH ROW BEGIN
  IF NOT (OLD.status <=> NEW.status) THEN
    IF OLD.status = 'Placed' AND NOT (NEW.status IN ('Preparing','Canceled')) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid status transition from Placed';
    ELSEIF OLD.status = 'Preparing' AND NOT (NEW.status IN ('Ready','Canceled')) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid status transition from Preparing';
    ELSEIF OLD.status = 'Ready' AND NOT (NEW.status IN ('Completed')) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid status transition from Ready';
    ELSEIF OLD.status IN ('Completed','Canceled') THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot change status after Completed or Canceled';
    END IF;
  END IF;
END//

CREATE TRIGGER order_items_same_location BEFORE INSERT ON order_items
FOR EACH ROW BEGIN
  DECLARE order_loc INT;
  DECLARE item_loc INT;
  SELECT location_id INTO order_loc FROM orders WHERE order_id = NEW.order_id;
  SELECT location_id INTO item_loc FROM menu_items WHERE item_id = NEW.item_id;
  IF order_loc <> item_loc THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Item is not served at the order''s location';
  END IF;
END//

DELIMITER ;
