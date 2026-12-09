-- FACTURACION ECUADOR - DEMOSTRACION MYSQL
-- Datos ficticios. IVA de ejemplo: 13%, verificar antes de uso real.
CREATE DATABASE IF NOT EXISTS facturacion_ecuador CHARACTER SET utf8mb4;
USE facturacion_ecuador;

CREATE TABLE empresas (
 id_empresa INT AUTO_INCREMENT PRIMARY KEY,
 ruc CHAR(13) NOT NULL UNIQUE,
 razon_social VARCHAR(200) NOT NULL,
 nombre_comercial VARCHAR(150),
 direccion_matriz VARCHAR(250),
 telefono VARCHAR(20), correo VARCHAR(150),
 obligado_contabilidad ENUM('SI','NO'),
 ambiente CHAR(1) DEFAULT '1', tipo_emision CHAR(1) DEFAULT '1'
);
CREATE TABLE clientes (
 id_cliente INT AUTO_INCREMENT PRIMARY KEY,
 tipo_identificacion CHAR(2) NOT NULL,
 identificacion VARCHAR(20) NOT NULL UNIQUE,
 razon_social VARCHAR(200) NOT NULL,
 direccion VARCHAR(250), telefono VARCHAR(20), correo VARCHAR(150)
);
CREATE TABLE impuestos (
 id_impuesto INT AUTO_INCREMENT PRIMARY KEY,
 codigo_sri CHAR(1), codigo_porcentaje VARCHAR(4),
 descripcion VARCHAR(100), porcentaje DECIMAL(5,2) NOT NULL
);
CREATE TABLE productos (
 id_producto INT AUTO_INCREMENT PRIMARY KEY,
 codigo VARCHAR(25) NOT NULL UNIQUE,
 descripcion VARCHAR(200) NOT NULL,
 tipo ENUM('PRODUCTO','SERVICIO'), precio DECIMAL(12,2) NOT NULL,
 stock INT DEFAULT 0, id_impuesto INT NOT NULL,
 FOREIGN KEY (id_impuesto) REFERENCES impuestos(id_impuesto)
);
CREATE TABLE formas_pago (
 codigo CHAR(2) PRIMARY KEY, descripcion VARCHAR(150)
);
CREATE TABLE facturas (
 id_factura INT AUTO_INCREMENT PRIMARY KEY,
 id_empresa INT NOT NULL, id_cliente INT NOT NULL,
 establecimiento CHAR(3) DEFAULT '001', punto_emision CHAR(3) DEFAULT '001',
 secuencial CHAR(9) NOT NULL, fecha_emision DATE NOT NULL,
 codigo_documento CHAR(2) DEFAULT '01', clave_acceso CHAR(49) UNIQUE,
 numero_autorizacion VARCHAR(49), fecha_autorizacion DATETIME,
 subtotal_0 DECIMAL(12,2) DEFAULT 0,
 subtotal_gravado DECIMAL(12,2) DEFAULT 0,
 subtotal DECIMAL(12,2) DEFAULT 0, descuento DECIMAL(12,2) DEFAULT 0,
 iva DECIMAL(12,2) DEFAULT 0, propina DECIMAL(12,2) DEFAULT 0,
 total DECIMAL(12,2) DEFAULT 0, moneda VARCHAR(15) DEFAULT 'DOLAR',
 estado ENUM('BORRADOR','PENDIENTE','AUTORIZADA','RECHAZADA','ANULADA') DEFAULT 'BORRADOR',
 xml_generado LONGTEXT, xml_autorizado LONGTEXT,
 FOREIGN KEY (id_empresa) REFERENCES empresas(id_empresa),
 FOREIGN KEY (id_cliente) REFERENCES clientes(id_cliente),
 UNIQUE (id_empresa, establecimiento, punto_emision, secuencial)
);
CREATE TABLE detalle_factura (
 id_detalle INT AUTO_INCREMENT PRIMARY KEY,
 id_factura INT NOT NULL, id_producto INT NOT NULL,
 descripcion VARCHAR(200), cantidad DECIMAL(12,4) NOT NULL,
 precio_unitario DECIMAL(12,4) NOT NULL,
 descuento DECIMAL(12,2) NOT NULL DEFAULT 0,
 porcentaje_iva DECIMAL(5,2) NOT NULL,
 subtotal DECIMAL(12,2) GENERATED ALWAYS AS (ROUND(cantidad*precio_unitario-descuento,2)) STORED,
 valor_iva DECIMAL(12,2) GENERATED ALWAYS AS (ROUND(subtotal*porcentaje_iva/100,2)) STORED,
 total DECIMAL(12,2) GENERATED ALWAYS AS (subtotal+valor_iva) STORED,
 FOREIGN KEY (id_factura) REFERENCES facturas(id_factura),
 FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
);
CREATE TABLE pagos (
 id_pago INT AUTO_INCREMENT PRIMARY KEY,
 id_factura INT NOT NULL, codigo_forma_pago CHAR(2) NOT NULL,
 valor DECIMAL(12,2) NOT NULL, plazo INT DEFAULT 0,
 unidad_tiempo VARCHAR(10) DEFAULT 'dias',
 FOREIGN KEY (id_factura) REFERENCES facturas(id_factura),
 FOREIGN KEY (codigo_forma_pago) REFERENCES formas_pago(codigo)
);

INSERT INTO empresas (ruc,razon_social,nombre_comercial,direccion_matriz,telefono,correo,obligado_contabilidad) VALUES
('0000000000000','COMERCIAL DEMOSTRACION S.A.','TECNO STORE','Av. Cevallos y Mera, Ambato','030000000','ventas@example.com','SI');
INSERT INTO clientes (tipo_identificacion,identificacion,razon_social,direccion,telefono,correo) VALUES
('05','0000000001','Juan Perez','Ambato','0900000001','juan@example.com'),
('05','0000000002','Maria Lopez','Riobamba','0900000002','maria@example.com'),
('05','0000000003','Carlos Torres','Quito','0900000003','carlos@example.com'),
('05','0000000004','Ana Martinez','Cuenca','0900000004','ana@example.com'),
('07','9999999999999','CONSUMIDOR FINAL',NULL,NULL,NULL);
INSERT INTO impuestos (codigo_sri,codigo_porcentaje,descripcion,porcentaje) VALUES
('2','0','IVA 0%',0),('2','10','IVA 13%',13),('2','4','IVA 15%',15),('2','5','IVA 5%',5);
INSERT INTO productos (codigo,descripcion,tipo,precio,stock,id_impuesto) VALUES
('P001','Laptop Lenovo','PRODUCTO',650,15,2),
('P002','Mouse inalambrico','PRODUCTO',15,50,2),
('P003','Teclado USB','PRODUCTO',25,30,2),
('P004','Monitor 24 pulgadas','PRODUCTO',180,12,2),
('P005','Impresora Epson','PRODUCTO',250,10,2),
('P006','Memoria USB 64GB','PRODUCTO',12,100,2),
('P007','Disco SSD 500GB','PRODUCTO',65,25,2),
('P008','Cable HDMI','PRODUCTO',8,60,2),
('S001','Mantenimiento preventivo','SERVICIO',35,0,2),
('S002','Soporte tecnico','SERVICIO',25,0,2);
INSERT INTO formas_pago VALUES
('01','Sin utilizacion del sistema financiero'),('16','Tarjeta de debito'),
('17','Dinero electronico'),('18','Tarjeta prepago'),('19','Tarjeta de credito'),
('20','Otros con utilizacion del sistema financiero'),('21','Endoso de titulos');

START TRANSACTION;
INSERT INTO facturas (id_empresa,id_cliente,secuencial,fecha_emision)
VALUES (1,1,'000000001',CURDATE());
SET @factura = LAST_INSERT_ID();
INSERT INTO detalle_factura (id_factura,id_producto,descripcion,cantidad,precio_unitario,descuento,porcentaje_iva)
SELECT @factura,p.id_producto,p.descripcion,CASE WHEN p.codigo='P002' THEN 2 ELSE 1 END,p.precio,0,i.porcentaje
FROM productos p JOIN impuestos i ON p.id_impuesto=i.id_impuesto
WHERE p.codigo IN ('P001','P002','P003');

-- Recalcular cabecera a partir de los detalles. Repetir tras cambios.
UPDATE facturas f JOIN (
 SELECT id_factura, SUM(CASE WHEN porcentaje_iva=0 THEN subtotal ELSE 0 END) AS base0,
 SUM(CASE WHEN porcentaje_iva>0 THEN subtotal ELSE 0 END) AS base_gravada,
 SUM(subtotal) AS base, SUM(descuento) AS descuentos, SUM(valor_iva) AS impuesto
 FROM detalle_factura WHERE id_factura=@factura GROUP BY id_factura
) d ON f.id_factura=d.id_factura
SET f.subtotal_0=d.base0,f.subtotal_gravado=d.base_gravada,f.subtotal=d.base,
 f.descuento=d.descuentos,f.iva=d.impuesto,f.total=d.base+d.impuesto+f.propina;
INSERT INTO pagos (id_factura,codigo_forma_pago,valor)
SELECT id_factura,'20',total FROM facturas WHERE id_factura=@factura;
COMMIT;

-- Consulta de cabecera y detalle.
SELECT CONCAT(f.establecimiento,'-',f.punto_emision,'-',f.secuencial) AS numero_factura,
 f.fecha_emision,e.ruc,e.razon_social AS empresa,c.identificacion,c.razon_social AS cliente,
 d.descripcion AS producto,d.cantidad,d.precio_unitario,d.descuento,d.subtotal AS subtotal_producto,
 d.porcentaje_iva,d.valor_iva,d.total AS total_linea,f.subtotal AS subtotal_factura,f.iva,f.total
FROM facturas f JOIN empresas e ON f.id_empresa=e.id_empresa
JOIN clientes c ON f.id_cliente=c.id_cliente
JOIN detalle_factura d ON f.id_factura=d.id_factura
WHERE f.id_factura=@factura;

-- Consultar pagos y resumen.
SELECT p.*,fp.descripcion FROM pagos p JOIN formas_pago fp ON p.codigo_forma_pago=fp.codigo WHERE p.id_factura=@factura;
SELECT id_factura,subtotal_0,subtotal_gravado,descuento,subtotal,iva,total,estado FROM facturas WHERE id_factura=@factura;
-- Resultado esperado: subtotal 705.00, IVA 91.65, total 796.65.
