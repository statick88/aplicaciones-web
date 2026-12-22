<?php
require_once __DIR__ . '/db.php';

function responder(array $body, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

function texto(string $campo): string
{
    $valor = $_POST[$campo] ?? null;
    return is_string($valor) ? trim($valor) : '';
}

function enteroId(mixed $valor): ?int
{
    return is_string($valor) && preg_match('/^[1-9][0-9]{0,9}$/D', $valor) && $valor <= 4294967295
        ? (int) $valor : null;
}

function idObligatorio(mixed $valor): int
{
    return enteroId($valor) ?? responder(['error' => 'ID inválido'], 400);
}

function campos(bool $producto): array
{
    $errores = [];
    $nombre = texto('nombre');
    if (!preg_match($producto ? '/^.{2,100}$/usD' : '/^.{1,100}$/usD', $nombre)) {
        $errores['nombre'] = 'Nombre obligatorio';
    }
    $datos = ['nombre' => $nombre];
    if ($producto) {
        $codigo = strtoupper(texto('codigo'));
        $precio = texto('precio');
        if (str_starts_with($precio, '.')) {
            $precio = '0' . $precio;
        }
        $categoria = enteroId($_POST['categoria_id'] ?? null);
        if (!preg_match('/^[A-Z0-9-]{3,20}$/D', $codigo)) {
            $errores['codigo'] = 'Código inválido';
        }
        if (!preg_match('/^[0-9]{1,8}(\.[0-9]{1,2})?$/D', $precio)) {
            $errores['precio'] = 'Precio inválido';
        }
        if (!$categoria || !query('SELECT id FROM categorias WHERE id=?', [$categoria])->fetchColumn()) {
            $errores['categoria_id'] = 'Seleccione una categoría';
        }
        $datos += ['codigo' => $codigo, 'precio' => $precio, 'categoria_id' => $categoria,
            'activo' => in_array(texto('activo'), ['on', '1'], true) ? 1 : 0];
    }
    if ($errores) {
        responder(['errores' => $errores], 422);
    }
    return $datos;
}

function leer(bool $producto, bool $individual, string $ausente): never
{
    $sql = $producto
        ? 'SELECT p.*, c.nombre AS categoria_nombre FROM productos p JOIN categorias c ON c.id=p.categoria_id'
        : 'SELECT c.id,c.nombre FROM categorias c';
    $clave = $producto ? 'p.id' : 'c.id';
    $params = [];
    if ($individual) {
        $sql .= " WHERE $clave=?";
        $params[] = idObligatorio($_GET['id'] ?? null);
    } elseif ($producto && isset($_GET['categoria'])) {
        $sql .= ' WHERE p.categoria_id=?';
        $params[] = idObligatorio($_GET['categoria']);
    }
    $datos = [];
    foreach (query("$sql ORDER BY $clave", $params) as $fila) {
        if ($producto) {
            $fila['categoria'] = ['id' => $fila['categoria_id'], 'nombre' => $fila['categoria_nombre']];
            unset($fila['categoria_nombre']);
        }
        $datos[] = $fila;
    }
    if ($individual && !$datos) {
        responder(['error' => $ausente], 404);
    }
    responder($individual ? $datos[0] : ['datos' => $datos]);
}

// La entidad y la acción son constantes de cada ruta, nunca parámetros HTTP.
function catalogo(string $entidad, string $accion): never
{
    ini_set('display_errors', '0');
    header('Content-Type: application/json; charset=utf-8');
    $lectura = in_array($accion, ['lista', 'detalle'], true);
    $metodo = $lectura ? 'GET' : 'POST';
    if ($_SERVER['REQUEST_METHOD'] !== $metodo) {
        header("Allow: $metodo");
        responder(['error' => 'Método no permitido'], 405);
    }
    $producto = $entidad === 'producto';
    $tabla = $producto ? 'productos' : 'categorias';
    $ausente = $producto ? 'Producto no encontrado' : 'Categoría no encontrada';
    try {
        if ($lectura) {
            leer($producto, $accion === 'detalle', $ausente);
        }
        $id = $accion === 'guardar' ? null : idObligatorio($_POST['id'] ?? null);
        if ($accion === 'eliminar') {
            $stmt = query("DELETE FROM $tabla WHERE id=?", [$id]);
            $mensaje = $producto ? 'Producto eliminado' : 'Categoría eliminada';
        } else {
            $datos = campos($producto);
            $asignaciones = implode(', ', array_map(fn($k) => "$k=:$k", array_keys($datos)));
            if ($accion === 'guardar') {
                query("INSERT INTO $tabla SET $asignaciones", $datos);
                responder(['id' => (int) db()->lastInsertId()], 201);
            }
            $stmt = query("UPDATE $tabla SET $asignaciones WHERE id=:id", $datos + ['id' => $id]);
            $mensaje = $producto ? 'Producto actualizado' : 'Categoría actualizada';
        }
        if (!$stmt->rowCount()) {
            responder(['error' => $ausente], 404);
        }
        responder(['mensaje' => $mensaje]);
    } catch (PDOException $e) {
        switch ($e->errorInfo[1] ?? null) {
            case 1062: responder(['error' => $producto ? 'El código ya existe' : 'La categoría ya existe'], 409);
            case 1451: responder(['error' => 'La categoría tiene productos'], 409);
            case 1452: responder(['errores' => ['categoria_id' => 'Seleccione una categoría']], 422);
        }
    } catch (Throwable $e) {
        // Respuesta pública uniforme, sin detalles de conexión ni de SQL.
    }
    responder(['error' => $lectura ? 'No se pudo consultar' : 'No se pudo guardar'], 500);
}
