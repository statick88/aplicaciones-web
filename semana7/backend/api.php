<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

function respond(int $status, array $body): never {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    respond(405, ['error' => 'Método no permitido']);
}

$tabla = $_GET['tabla'] ?? null;
if (!is_string($tabla) || !in_array($tabla, ['facturas', 'formas_pago'], true)) {
    respond(400, ['error' => 'Tabla no permitida']);
}

$id = $_GET['id'] ?? null;
if (is_array($id) || ($id !== null && (!is_string($id) || !preg_match('/^[1-9][0-9]*$/', $id)))) {
    respond(400, ['error' => 'Identificador inválido']);
}

try {
    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', getenv('DB_HOST') ?: 'db', getenv('DB_PORT') ?: '3306', getenv('DB_NAME') ?: 'facturacion_ecuador');
    $pdo = new PDO($dsn, getenv('DB_USER') ?: 'factura_demo', getenv('DB_PASSWORD') ?: 'factura_demo_local', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);

    if ($tabla === 'formas_pago') {
        if ($id !== null) respond(400, ['error' => 'Identificador no admitido para esta tabla']);
        respond(200, ['data' => $pdo->query('SELECT codigo, descripcion FROM formas_pago ORDER BY codigo')->fetchAll()]);
    }
    if ($id === null) {
        respond(200, ['data' => $pdo->query('SELECT id_factura AS id, establecimiento, punto_emision, secuencial, fecha_emision, total, moneda FROM facturas ORDER BY id_factura')->fetchAll()]);
    }

    $header = $pdo->prepare('SELECT f.id_factura AS id, f.establecimiento, f.punto_emision, f.secuencial, f.fecha_emision, f.moneda, f.subtotal_0, f.subtotal_gravado, f.subtotal, f.iva, f.descuento, f.propina, f.total, e.ruc, e.razon_social AS empresa_razon_social, e.direccion_matriz, e.telefono AS empresa_telefono, e.correo AS empresa_correo, c.identificacion, c.razon_social AS cliente_razon_social, c.direccion AS cliente_direccion, c.telefono AS cliente_telefono, c.correo AS cliente_correo FROM facturas f JOIN empresas e ON e.id_empresa=f.id_empresa JOIN clientes c ON c.id_cliente=f.id_cliente WHERE f.id_factura=?');
    $header->execute([(int)$id]); $row = $header->fetch();
    if (!$row) respond(404, ['error' => 'Factura no encontrada']);
    $details = $pdo->prepare('SELECT descripcion, cantidad, precio_unitario, descuento, porcentaje_iva, subtotal, valor_iva, total FROM detalle_factura WHERE id_factura=? ORDER BY id_detalle'); $details->execute([(int)$id]);
    $payments = $pdo->prepare('SELECT p.codigo_forma_pago, fp.descripcion, p.valor, p.plazo, p.unidad_tiempo FROM pagos p JOIN formas_pago fp ON fp.codigo=p.codigo_forma_pago WHERE p.id_factura=? ORDER BY p.id_pago'); $payments->execute([(int)$id]);
    $invoice = $row;
    foreach (['id', 'subtotal_0', 'subtotal_gravado', 'subtotal', 'iva', 'descuento', 'propina', 'total'] as $field) $invoice[$field] = (float)$row[$field];
    $invoice['empresa'] = ['ruc'=>$row['ruc'], 'razon_social'=>$row['empresa_razon_social'], 'direccion_matriz'=>$row['direccion_matriz'], 'telefono'=>$row['empresa_telefono'], 'correo'=>$row['empresa_correo']];
    $invoice['cliente'] = ['identificacion'=>$row['identificacion'], 'razon_social'=>$row['cliente_razon_social'], 'direccion'=>$row['cliente_direccion'], 'telefono'=>$row['cliente_telefono'], 'correo'=>$row['cliente_correo']];
    foreach (['ruc','empresa_razon_social','direccion_matriz','empresa_telefono','empresa_correo','identificacion','cliente_razon_social','cliente_direccion','cliente_telefono','cliente_correo'] as $field) unset($invoice[$field]);
    $invoice['detalles'] = array_map(function (array $line): array {
        foreach (['cantidad', 'precio_unitario', 'descuento', 'porcentaje_iva', 'subtotal', 'valor_iva', 'total'] as $field) $line[$field] = (float)$line[$field];
        return $line;
    }, $details->fetchAll());
    $invoice['pagos'] = array_map(function (array $payment): array {
        $payment['valor'] = (float)$payment['valor']; $payment['plazo'] = (int)$payment['plazo']; return $payment;
    }, $payments->fetchAll());
    respond(200, ['data' => $invoice]);
} catch (Throwable $exception) {
    error_log('Invoice API database error: ' . $exception->getMessage());
    respond(503, ['error' => 'Servicio de datos no disponible']);
}
