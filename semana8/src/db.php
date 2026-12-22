<?php
function db(): PDO
{
    static $db;
    return $db ??= new PDO('mysql:host=db;charset=utf8mb4;dbname=' . getenv('MYSQL_DATABASE'),
        getenv('MYSQL_USER'), getenv('MYSQL_PASSWORD'), [
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            Pdo\Mysql::ATTR_FOUND_ROWS => true,
        ]);
}

function query(string $sql, array $params = []): PDOStatement
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt;
}
