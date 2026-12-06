USE campus_food;

-- Sample users (password_hash values are placeholders, replace with real bcrypt hashes from your API)
INSERT INTO users (name, email, password_hash, role) VALUES
 ('Admin User',   'admin@fairfield.edu',   '$2b$10$eBsjPdED9UNFqWxRexoKjeM6OoF9byfJrX2fwzw8RBIW7SFlblo2W', 'admin'),
 ('Staff One',    'staff1@fairfield.edu',  '$2b$10$eBsjPdED9UNFqWxRexoKjeM6OoF9byfJrX2fwzw8RBIW7SFlblo2W', 'dining_staff'),
 ('Student One',  'student1@fairfield.edu','$2b$10$eBsjPdED9UNFqWxRexoKjeM6OoF9byfJrX2fwzw8RBIW7SFlblo2W', 'student'),
 ('Student Two',  'student2@fairfield.edu','$2b$10$eBsjPdED9UNFqWxRexoKjeM6OoF9byfJrX2fwzw8RBIW7SFlblo2W', 'student');

INSERT INTO dining_locations (name, building, opening_time, closing_time) VALUES
 ('Main Dining Hall', 'Campus Center', '07:00:00', '21:00:00'),
 ('Campus Cafe',      'Library',       '08:00:00', '17:00:00');

INSERT INTO staff_assignments (user_id, location_id) VALUES (2, 1);

INSERT INTO menu_items (location_id, name, category, price) VALUES
 (1, 'Cheeseburger', 'Entrees',   8.50),
 (1, 'Caesar Salad', 'Salads',    7.25),
 (1, 'Fries',        'Sides',     3.50),
 (2, 'Latte',        'Beverages', 4.25),
 (2, 'Bagel',        'Breakfast', 3.00);

INSERT INTO inventory (item_id, quantity) VALUES
 (1, 50), (2, 30), (3, 80), (4, 100), (5, 40);
