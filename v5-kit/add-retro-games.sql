-- Adds a Retro Games category and 18 games. Run it once.
-- Prices and stock are placeholders, so change them first.
USE videogamestore;

START TRANSACTION;

INSERT INTO categories (name, description)
VALUES ('Retro Games', 'Cartridges and discs from 1996 to 2004.');

SET @retro = LAST_INSERT_ID();

INSERT INTO products (name, price, category_id, description, image_url, stock, featured, subcategory)
VALUES
    ('Super Mario 64', 44.99, @retro, 'Mario''s first 3D adventure, in a castle full of paintings.', 'sm64.webp', 12, 1, 'Adventure'),
    ('Wave Race 64', 24.99, @retro, 'Jet Ski racing over waves that really move.', 'wave.webp', 12, 0, 'Racing'),
    ('Pilotwings 64', 29.99, @retro, 'Hang gliders, rocket belts and gyrocopters.', 'pilot.webp', 12, 0, 'Simulation'),
    ('Mario Kart 64', 49.99, @retro, 'Four-player karting with a blue shell for everyone.', 'mk64.webp', 12, 0, 'Racing'),
    ('GoldenEye 007', 34.99, @retro, 'Split-screen spy missions for up to four.', 'golden.webp', 3, 1, 'Shooter'),
    ('Star Fox 64', 34.99, @retro, 'Fly an Arwing with a very chatty squad.', 'fox.webp', 12, 0, 'Shooter'),
    ('The Legend of Zelda: Ocarina of Time', 49.99, @retro, 'Hyrule in 3D, with a horse and an ocarina.', 'oot.webp', 12, 1, 'Adventure'),
    ('Banjo-Kazooie', 34.99, @retro, 'A bear and a bird collect absolutely everything.', 'banjo.webp', 12, 0, 'Adventure'),
    ('F-Zero X', 29.99, @retro, 'Thirty racers on one track at silly speeds.', 'fzero.webp', 12, 0, 'Racing'),
    ('Super Smash Bros.', 54.99, @retro, 'Nintendo''s heroes knock each other off the screen.', 'smash.webp', 12, 0, 'Fighting'),
    ('Sonic Adventure', 29.99, @retro, 'Sonic''s first big 3D adventure.', 'sonic.webp', 12, 1, 'Adventure'),
    ('Soulcalibur', 24.99, @retro, 'A weapons fighter that still looks sharp.', 'soul.webp', 12, 0, 'Fighting'),
    ('Halo: Combat Evolved', 19.99, @retro, 'Where Master Chief''s story starts.', 'haloce.webp', 12, 0, 'Shooter'),
    ('Super Smash Bros. Melee', 54.99, @retro, 'The fast one people still hold tournaments for.', 'melee.webp', 1, 1, 'Fighting'),
    ('Final Fantasy X', 19.99, @retro, 'Tidus, Yuna and a long walk across Spira.', 'ffx.webp', 12, 0, 'RPG'),
    ('Katamari Damacy', 34.99, @retro, 'Roll a sticky ball until it''s the size of a star.', 'katamari.webp', 12, 1, 'Puzzle'),
    ('Halo 2', 14.99, @retro, 'Dual wielding, and a story told from both sides.', 'halo2.webp', 12, 0, 'Shooter'),
    ('Metroid Prime 2: Echoes', 39.99, @retro, 'Samus splits her time between light and dark worlds.', 'prime2.webp', 12, 0, 'Action');

COMMIT;
