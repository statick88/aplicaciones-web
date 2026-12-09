-- Datos ficticios adicionales del ejercicio de clase.
USE facturacion_ecuador;

START TRANSACTION;

-- INSERTAR FACTURAS SIN DUPLICAR REGISTROS

INSERT IGNORE INTO facturas (
    id_empresa, id_cliente, secuencial, fecha_emision
) VALUES
(1, 2, '000000002', '2026-12-04'),
(1, 3, '000000003', '2026-12-05'),
(1, 4, '000000004', '2026-12-06'),
(1, 5, '000000005', '2026-12-07'),
(1, 1, '000000006', '2026-12-08');


-- RECUPERAR LOS ID DE LAS FACTURAS

SET @f2 = (SELECT id_factura FROM facturas
WHERE id_empresa = 1 AND establecimiento = '001'
AND punto_emision = '001' AND secuencial = '000000002');

SET @f3 = (SELECT id_factura FROM facturas
WHERE id_empresa = 1 AND establecimiento = '001'
AND punto_emision = '001' AND secuencial = '000000003');

SET @f4 = (SELECT id_factura FROM facturas
WHERE id_empresa = 1 AND establecimiento = '001'
AND punto_emision = '001' AND secuencial = '000000004');

SET @f5 = (SELECT id_factura FROM facturas
WHERE id_empresa = 1 AND establecimiento = '001'
AND punto_emision = '001' AND secuencial = '000000005');

SET @f6 = (SELECT id_factura FROM facturas
WHERE id_empresa = 1 AND establecimiento = '001'
AND punto_emision = '001' AND secuencial = '000000006');


-- INSERTAR DETALLES SIN DUPLICAR PRODUCTOS

INSERT INTO detalle_factura (
    id_factura, id_producto, descripcion,
    cantidad, precio_unitario, descuento,
    porcentaje_iva
)
SELECT t.*
FROM (
    SELECT @f2 AS factura, 4 AS producto,
    'Monitor 24 pulgadas' AS descripcion,
    1 AS cantidad, 180 AS precio,
    0 AS descuento, 13 AS iva

    UNION ALL
    SELECT @f2, 2, 'Mouse inalambrico', 1, 15, 0, 13

    UNION ALL
    SELECT @f3, 5, 'Impresora Epson', 1, 250, 0, 13

    UNION ALL
    SELECT @f3, 6, 'Memoria USB 64GB', 2, 12, 0, 13

    UNION ALL
    SELECT @f4, 7, 'Disco SSD 500GB', 1, 65, 0, 13

    UNION ALL
    SELECT @f4, 9, 'Mantenimiento preventivo', 1, 35, 0, 13

    UNION ALL
    SELECT @f5, 3, 'Teclado USB', 1, 25, 0, 13

    UNION ALL
    SELECT @f5, 8, 'Cable HDMI', 3, 8, 0, 13

    UNION ALL
    SELECT @f6, 1, 'Laptop Lenovo', 1, 650, 25, 13

    UNION ALL
    SELECT @f6, 10, 'Soporte tecnico', 1, 25, 0, 13

) AS t
WHERE NOT EXISTS (
    SELECT 1 FROM detalle_factura d
    WHERE d.id_factura = t.factura
    AND d.id_producto = t.producto
);


-- CALCULAR LOS TOTALES DE LAS FACTURAS

UPDATE facturas f
INNER JOIN (
    SELECT
        id_factura,
        SUM(CASE WHEN porcentaje_iva = 0
            THEN subtotal ELSE 0 END) AS base_cero,
        SUM(CASE WHEN porcentaje_iva > 0
            THEN subtotal ELSE 0 END) AS base_gravada,
        SUM(subtotal) AS subtotal_calculado,
        SUM(descuento) AS descuento_calculado,
        SUM(valor_iva) AS iva_calculado,
        SUM(total) AS total_calculado
    FROM detalle_factura
    GROUP BY id_factura
) d ON f.id_factura = d.id_factura
SET
    f.subtotal_0 = d.base_cero,
    f.subtotal_gravado = d.base_gravada,
    f.subtotal = d.subtotal_calculado,
    f.descuento = d.descuento_calculado,
    f.iva = d.iva_calculado,
    f.total = d.total_calculado + f.propina
WHERE f.id_factura IN (@f2, @f3, @f4, @f5, @f6);


-- INSERTAR PAGOS SIN DUPLICARLOS

INSERT INTO pagos (
    id_factura, codigo_forma_pago, valor
)
SELECT
    f.id_factura,
    CASE
        WHEN f.id_factura = @f2 THEN '01'
        WHEN f.id_factura = @f3 THEN '19'
        WHEN f.id_factura = @f4 THEN '20'
        WHEN f.id_factura = @f5 THEN '01'
        WHEN f.id_factura = @f6 THEN '16'
    END,
    f.total
FROM facturas f
WHERE f.id_factura IN (@f2, @f3, @f4, @f5, @f6)
AND NOT EXISTS (
    SELECT 1 FROM pagos p
    WHERE p.id_factura = f.id_factura
);

COMMIT;


-- VISUALIZAR LAS FACTURAS

SELECT * FROM facturas;

SELECT * FROM detalle_factura;
