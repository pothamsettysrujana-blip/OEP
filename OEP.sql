CREATE DATABASE Online_Event_Planner;
USE online_event_planner;

CREATE TABLE IF NOT EXISTS admins (
    admin_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(15),
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
    category_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    image VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS packages (
    package_id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    name ENUM('Basic','Standard','Premium') NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    features TEXT,
    FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bookings (
    booking_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    package_id INT NOT NULL,
    event_date DATE NOT NULL,
    venue VARCHAR(255),
    guests INT DEFAULT 0,
    notes TEXT,
    total_amount DECIMAL(10,2) NOT NULL,
    status ENUM('Pending','Confirmed','Cancelled','Completed') DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (package_id) REFERENCES packages(package_id)
);

CREATE TABLE IF NOT EXISTS payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT NOT NULL,
    razorpay_order_id VARCHAR(100),
    razorpay_payment_id VARCHAR(100),
    amount DECIMAL(10,2) NOT NULL,
    status ENUM('Created','Paid','Failed') DEFAULT 'Created',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reviews (
    review_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    booking_id INT NOT NULL UNIQUE,
    rating TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE
);

-- Sample data: 10 categories
INSERT IGNORE INTO categories (name, description) VALUES
('Wedding', 'Complete wedding planning and decoration'),
('Birthday', 'Fun birthday party planning for all ages'),
('Corporate', 'Conferences, meetings and office events'),
('Engagement', 'Elegant engagement ceremonies'),
('Baby Shower', 'Sweet baby shower celebrations'),
('Anniversary', 'Romantic anniversary celebrations'),
('Farewell', 'Farewell and retirement parties'),
('Festival', 'Festival and cultural events'),
('Concert', 'Music shows and live concerts'),
('Housewarming', 'Griha pravesh and housewarming functions');

-- 3 packages for every category
INSERT INTO packages (category_id, name, price, features)
SELECT c.category_id, t.name, t.price, t.features
FROM categories c
CROSS JOIN (
    SELECT 'Basic' AS name, 15000 AS price, 'Basic decoration, Sound system, Event coordinator' AS features
    UNION ALL
    SELECT 'Standard', 35000, 'Theme decoration, Catering for 50, Photography, DJ'
    UNION ALL
    SELECT 'Premium', 75000, 'Luxury decoration, Catering for 150, Photo and video, Live entertainment, Dedicated manager'
) t
WHERE NOT EXISTS (SELECT 1 FROM packages p WHERE p.category_id = c.category_id);

describe users;
select * from users;

SET SQL_SAFE_UPDATES = 0;

DROP TEMPORARY TABLE IF EXISTS pkg_data;
CREATE TEMPORARY TABLE pkg_data (
    cat VARCHAR(100), pkg VARCHAR(20), price DECIMAL(10,2), features TEXT
);

INSERT INTO pkg_data (cat, pkg, price, features) VALUES
('Wedding','Basic',60000,'Mandap and stage decoration,Flower garlands,Sound system,Basic lighting,Event coordinator'),
('Wedding','Standard',150000,'Theme mandap decoration,Catering for 150 guests,Photography,Bridal makeup artist,DJ and music'),
('Wedding','Premium',350000,'Royal mandap and floral decoration,Catering for 500 guests,Photo and video with drone,Bridal and groom makeup,Live band and DJ,Dedicated wedding manager'),

('Birthday','Basic',8000,'Balloon decoration,Birthday banner,Cake table setup,Music system,Party host'),
('Birthday','Standard',20000,'Theme decoration,Catering for 50 guests,Photography,DJ and games,Return gifts'),
('Birthday','Premium',45000,'Premium theme decoration,Catering for 100 guests,Photo and video,Anchor with games and DJ,Dedicated party manager'),

('Corporate','Basic',20000,'Conference hall setup,Projector and sound system,Registration desk,Tea and snacks,Event coordinator'),
('Corporate','Standard',60000,'Stage and branding setup,Lunch for 100 attendees,Professional photography,Live streaming support,Event anchor'),
('Corporate','Premium',150000,'Premium venue branding,Catering for 300 attendees,Photo and video coverage,Live streaming and recording,Guest speaker coordination,Dedicated event manager'),

('Engagement','Basic',30000,'Stage and ring ceremony decoration,Flower decoration,Sound system,Basic lighting,Event coordinator'),
('Engagement','Standard',80000,'Theme stage decoration,Catering for 100 guests,Photography,Ring ceremony setup,Music and DJ'),
('Engagement','Premium',200000,'Royal stage and floral decoration,Catering for 250 guests,Photo and video with drone,Makeup artist for couple,Live music,Dedicated event manager'),

('Baby Shower','Basic',10000,'Balloon and flower decoration,Baby shower banner,Cake and dessert table,Music system,Event coordinator'),
('Baby Shower','Standard',25000,'Theme decoration,Catering for 40 guests,Photography,Games and activities,Return gifts'),
('Baby Shower','Premium',55000,'Premium theme and photo booth,Catering for 80 guests,Photo and video,Games with anchor,Gift hampers,Dedicated manager'),

('Anniversary','Basic',12000,'Romantic flower decoration,Candle lighting setup,Cake table setup,Music system,Event coordinator'),
('Anniversary','Standard',30000,'Theme decoration,Candlelight dinner for 20 guests,Photography,Live music,Memory wall'),
('Anniversary','Premium',70000,'Luxury romantic decoration,Catering for 60 guests,Photo and video,Live band performance,Couple photoshoot,Dedicated manager'),

('Farewell','Basic',10000,'Stage and banner setup,Sound system,Snacks and refreshments,Memento table,Event coordinator'),
('Farewell','Standard',25000,'Theme decoration,Lunch for 80 guests,Photography,Anchor and music,Mementos and gifts'),
('Farewell','Premium',55000,'Premium stage branding,Catering for 200 guests,Photo and video,Anchor with entertainment,Tribute video,Dedicated manager'),

('Festival','Basic',25000,'Traditional decoration,Lighting setup,Sound system,Pooja and ritual arrangements,Event coordinator'),
('Festival','Standard',70000,'Theme and cultural decoration,Catering for 150 guests,Photography,Cultural performance arrangement,Stage setup'),
('Festival','Premium',180000,'Grand festival decoration,Catering for 500 guests,Photo and video,Folk and cultural performers,Decorative lighting show,Dedicated manager'),

('Concert','Basic',50000,'Stage and sound setup,Basic stage lighting,Ticket counter setup,Security staff,Event coordinator'),
('Concert','Standard',150000,'LED screen and stage,Professional sound and lights,Seating for 300,Photography,Artist coordination'),
('Concert','Premium',400000,'Grand stage with LED wall,Line array sound and lights,Seating for 1000,Photo and video coverage,Live streaming,Dedicated event manager'),

('Housewarming','Basic',8000,'Flower and mango leaf decoration,Pooja setup,Rangoli design,Music system,Event coordinator'),
('Housewarming','Standard',20000,'Traditional theme decoration,Catering for 50 guests,Photography,Priest and pooja coordination,Return gifts'),
('Housewarming','Premium',45000,'Premium floral decoration,Catering for 100 guests,Photo and video,Priest and pooja arrangement,Gift hampers,Dedicated manager');

UPDATE packages p
JOIN categories c ON c.category_id = p.category_id
JOIN pkg_data d ON d.cat = c.name AND d.pkg = p.name
SET p.price = d.price, p.features = d.features;

DROP TEMPORARY TABLE pkg_data;
SET SQL_SAFE_UPDATES = 1;

SELECT c.name AS category, p.name AS package, p.price, p.features
FROM packages p JOIN categories c ON c.category_id = p.category_id
ORDER BY c.name, FIELD(p.name, 'Basic', 'Standard', 'Premium');

USE online_event_planner;
UPDATE admins SET name = 'Srujana' WHERE email = 'pothamsettysrujana@gmail.com';
UPDATE users SET name = 'Madhuri' WHERE email = 'srujana.8074@gmail.com';
select * from admins;
UPDATE users SET name = 'Srujana' WHERE email = 'pothamsettysrujana@gmail.com';