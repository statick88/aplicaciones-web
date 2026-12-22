SET NAMES utf8mb4;
CREATE TABLE categorias (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    CHECK (CHAR_LENGTH(TRIM(nombre)) > 0)
) CHARACTER SET utf8mb4;
CREATE TABLE productos (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(20) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    precio DECIMAL(10,2) NOT NULL CHECK (precio >= 0),
    categoria_id INT UNSIGNED NOT NULL,
    activo TINYINT NOT NULL CHECK (activo IN (0,1)),
    CHECK (CHAR_LENGTH(TRIM(nombre)) >= 2),
    FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE RESTRICT
) CHARACTER SET utf8mb4;
INSERT INTO categorias (nombre) VALUES ('Periféricos'), ('Monitores');
INSERT INTO productos (codigo,nombre,precio,categoria_id,activo)
SELECT 'TEC-001','Teclado',25,id,1 FROM categorias WHERE nombre='Periféricos';
