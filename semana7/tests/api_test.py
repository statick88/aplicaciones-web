#!/usr/bin/env python3
"""Read-only public API checks for the isolated classroom fixture stack."""
import argparse
from decimal import Decimal, ROUND_HALF_UP
import json
import sys
import urllib.error
import urllib.request

ASSERTIONS = 0


def request(url, method="GET"):
    req = urllib.request.Request(url, method=method)
    try:
        response = urllib.request.urlopen(req, timeout=15)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        return response.status, json.loads(response.read()), response.headers


def check(condition, message):
    global ASSERTIONS
    ASSERTIONS += 1
    if not condition:
        raise AssertionError(message)


def amount(value):
    return Decimal(str(value))


def snapshot(base):
    status, listing, _ = request(base + "?tabla=facturas")
    check(status == 200, "invoice listing failed")
    records = []
    for item in listing["data"]:
        status, response, _ = request(base + "?tabla=facturas&id=" + str(item["id"]))
        check(status == 200, "invoice detail failed")
        records.append(response["data"])
    return listing["data"], records


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", required=True)
    base = parser.parse_args().base_url.rstrip("/") + "/api/api.php"
    before = snapshot(base)
    listing, invoices = before
    check(len(invoices) >= 6, "classroom invoices missing")
    first = next(item for item in invoices if item["id"] == 1)
    number = "-".join(first[key] for key in ("establecimiento", "punto_emision", "secuencial"))
    check(number == "001-001-000000001", "invoice number zeroes lost")
    check((first["subtotal"], first["iva"], first["total"]) == (705, 91.65, 796.65),
          "first invoice authoritative totals incorrect")

    for invoice in invoices:
        details = invoice["detalles"]
        check(bool(details), "classroom invoice has no detail")
        check(all(payment["descripcion"] for payment in invoice["pagos"]),
              "payment description missing")
        check(sum(amount(line["subtotal"]) for line in details) == amount(invoice["subtotal"]),
              "net subtotal differs from stored lines")
        check(amount(invoice["subtotal_0"]) + amount(invoice["subtotal_gravado"]) == amount(invoice["subtotal"]),
              "tax bases differ from net subtotal")
        check(sum(amount(line["valor_iva"]) for line in details) == amount(invoice["iva"]),
              "invoice tax differs from stored lines")
        check(amount(invoice["total"]) == amount(invoice["subtotal"]) + amount(invoice["iva"]) + amount(invoice["propina"]),
              "discount applied twice or total inconsistent")
        for line in details:
            net = (amount(line["cantidad"]) * amount(line["precio_unitario"]) - amount(line["descuento"]))
            check(net.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) == amount(line["subtotal"]),
                  "line net subtotal does not match classroom calculation")

    cases = [
        ("?tabla=facturas&id=0", "GET", 400, "Identificador inválido"),
        ("?tabla=facturas&id[]=1", "GET", 400, "Identificador inválido"),
        ("?tabla=productos", "GET", 400, "Tabla no permitida"),
        ("?tabla=facturas", "POST", 405, "Método no permitido"),
        ("?tabla=facturas&id=999", "GET", 404, "Factura no encontrada"),
    ]
    for suffix, method, expected_status, expected_error in cases:
        status, response, headers = request(base + suffix, method)
        check(status == expected_status, f"{method} {suffix}: expected {expected_status}, got {status}")
        check(response == {"error": expected_error}, f"unexpected error response for {suffix}")
        if status == 405:
            check(headers.get("Allow") == "GET", "missing Allow header")
        check(snapshot(base) == before, f"rejected request changed stored invoice data: {suffix}")

    print(f"PASS: {len(invoices)} classroom invoices; {ASSERTIONS} API assertions; "
          "first totals 705.00/91.65/796.65; rejected input preserved all public records")


if __name__ == "__main__":
    try:
        main()
    except (AssertionError, urllib.error.URLError, KeyError, ValueError) as error:
        print(f"FAIL: {error}", file=sys.stderr)
        sys.exit(1)
