import { Invoice } from './invoice';

export const invoiceFixture: Invoice = {
  id: 1,
  establecimiento: '001',
  punto_emision: '001',
  secuencial: '000000001',
  fecha_emision: '2026-01-02',
  moneda: 'DOLAR',
  subtotal_0: 0,
  subtotal_gravado: 705,
  subtotal: 705,
  iva: 91.65,
  descuento: 12.5,
  propina: 3,
  total: 799.65,
  empresa: {
    ruc: '0000000000000',
    razon_social: 'COMERCIAL DEMOSTRACION S.A. CON NOMBRE LARGO',
    direccion_matriz: 'Av. Cevallos y Mera, Ambato',
    telefono: '030000000',
    correo: 'ventas@example.com'
  },
  cliente: {
    identificacion: '0000000001',
    razon_social: 'Juan Perez con nombre largo',
    direccion: 'Dirección de prueba, Ambato',
    telefono: '0900000001',
    correo: 'juan@example.com'
  },
  detalles: [{
    descripcion: 'Laptop Lenovo', cantidad: 1, precio_unitario: 650,
    descuento: 0, porcentaje_iva: 13, subtotal: 650, valor_iva: 84.5, total: 734.5
  }],
  pagos: [{
    codigo_forma_pago: '20', descripcion: 'Otros con utilización del sistema financiero',
    valor: 796.65, plazo: 0, unidad_tiempo: 'dias'
  }]
};
