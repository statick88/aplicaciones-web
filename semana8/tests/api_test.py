"""Contrato HTTP. Ejecutar únicamente sobre el proyecto de desarrollo semana8."""
import argparse
import json
import uuid
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--base-url', required=True)
base = parser.parse_args().base_url.rstrip('/') + '/api/'
checks = 0
owned = {'producto': [], 'categoria': []}


def equal(actual, expected, label):
    global checks
    checks += 1
    if actual != expected:
        raise AssertionError(f'{label}: esperado {str(expected)[:180]}, recibido {str(actual)[:180]}')


def call(route, data=None, status=200, method=None):
    path, _, query = route.partition('?')
    req = Request(base + path + '.php' + ('?' + query if query else ''), method=method,
                  data=None if data is None else urlencode(data).encode())
    try:
        response = urlopen(req, timeout=5)
    except HTTPError as exc:
        response = exc
    with response:
        body = response.read()
        equal((response.status, response.headers.get_content_type()), (status, 'application/json'), route)
        return json.loads(body)


def rows(route):
    body = call(route)
    equal(list(body), ['datos'], route)
    return body['datos']


def state():
    return rows('categorias'), rows('productos')


def reject(route, data, status, expected, method=None):
    before = state()
    equal(call(route, data, status, method), expected, route)
    equal(state(), before, 'sin cambios: ' + route)


def create(kind, data):
    result = call('guardar_' + kind, data, 201)
    ident = result['id']
    owned[kind].append(ident)
    equal(type(ident) is int and ident > 0 and len(result) == 1, True, 'id creado')
    return ident


def remove(kind, ident):
    message = 'Producto eliminado' if kind == 'producto' else 'Categoría eliminada'
    equal(call('eliminar_' + kind, {'id': ident}), {'mensaje': message}, kind)
    owned[kind].remove(ident)


def suite():
    initial = state()
    equal({'Periféricos', 'Monitores'} <= {c['nombre'] for c in initial[0]}, True, 'categorías iniciales')
    equal(any(p['nombre'] == 'Teclado' and p['precio'] == '25.00' and
              p['categoria']['nombre'] == 'Periféricos' for p in initial[1]), True, 'ejemplo de clase')
    tag = uuid.uuid4().hex[:12]
    a = create('categoria', {'nombre': ' A' + tag + ' '})
    b = create('categoria', {'nombre': 'B' + tag})
    first = {'id': a, 'nombre': 'A' + tag}
    equal(call(f'categoria?id={a}'), first, 'nombre recortado')
    equal(call('actualizar_categoria', {'id': b, 'nombre': tag}), {'mensaje': 'Categoría actualizada'}, 'editar')
    reject('guardar_categoria', {'nombre': ' '}, 422, {'errores': {'nombre': 'Nombre obligatorio'}})
    reject('actualizar_categoria', {'id': b, 'nombre': first['nombre']}, 409, {'error': 'La categoría ya existe'})
    data = {'codigo': tag, 'nombre': ' Ratón ', 'precio': '0', 'categoria_id': a, 'activo': 'on'}
    p = create('producto', data)
    record = dict(data, id=p, codigo=tag.upper(), nombre='Ratón', precio='0.00', activo=1, categoria=first)
    equal(call(f'producto?id={p}'), record, 'producto normalizado')
    equal(rows(f'productos?categoria={a}'), [record], 'filtro')
    reject('guardar_producto', dict(data, codigo=tag.upper()), 409, {'error': 'El código ya existe'})
    reject('eliminar_categoria', {'id': a}, 409, {'error': 'La categoría tiene productos'})
    for field, values, message in [
        ('codigo', ['ab', 'x' * 21, 'xy!'], 'Código inválido'),
        ('nombre', [' x ', ''], 'Nombre obligatorio'),
        ('precio', ['', '-1', 'NaN', '1e999', '100000000', '1.001'], 'Precio inválido'),
        ('categoria_id', ['', '-1', '3.1', '4294967295'], 'Seleccione una categoría'),
    ]:
        for value in values:
            reject('actualizar_producto', dict(data, id=p, **{field: value}), 422, {'errores': {field: message}})
    data.pop('activo')
    data.update(id=p, categoria_id=b, precio='25')
    equal(call('actualizar_producto', data), {'mensaje': 'Producto actualizado'}, 'editar')
    record.update(categoria_id=b, categoria={'id': b, 'nombre': tag}, precio='25.00', activo=0)
    equal(rows(f'productos?categoria={b}'), [record], 'relación y checkbox editados')
    equal(rows(f'productos?categoria={a}'), [], 'filtro anterior')
    equal(call('actualizar_producto', dict(data, precio='.50')), {'mensaje': 'Producto actualizado'}, 'editar con .50')
    equal(call(f'producto?id={p}')['precio'], '0.50', 'precio tras editar')
    fraccion = create('producto', dict(data, codigo=tag + '-F', precio='.50'))
    equal(call(f'producto?id={fraccion}')['precio'], '0.50', 'precio tras crear')
    remove('producto', fraccion)
    for kind in owned:
        reject(kind + '?id=1.5', None, 400, {'error': 'ID inválido'})
        reject('eliminar_' + kind, {'id': '0'}, 400, {'error': 'ID inválido'})
        reject('guardar_' + kind, None, 405, {'error': 'Método no permitido'})
        reject(kind, {}, 405, {'error': 'Método no permitido'})
    reject('productos?categoria=x', None, 400, {'error': 'ID inválido'})
    for kind, ident, missing in [('producto', p, 'Producto no encontrado'), ('categoria', a, 'Categoría no encontrada')]:
        remove(kind, ident)
        reject(f'{kind}?id={ident}', None, 404, {'error': missing})
        reject('eliminar_' + kind, {'id': ident}, 404, {'error': missing})
        reject('actualizar_' + kind, dict(data, id=ident), 404, {'error': missing})
    remove('categoria', b)
    equal(state(), initial, 'datos preexistentes intactos')


try:
    try:
        suite()
    finally:
        for entity, ids in owned.items():
            for ident in ids[:]:
                remove(entity, ident)
except Exception as exc:
    raise SystemExit(f'FAIL ({checks} comprobaciones): {str(exc)[:400]}')
print(f'OK ({checks} comprobaciones)')
