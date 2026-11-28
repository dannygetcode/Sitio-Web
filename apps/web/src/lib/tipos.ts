// Formas que devuelve la API (ver /api/docs). Se mantienen a mano porque son pocas.

export type EstadoPedido = 'PENDIENTE_PAGO' | 'PAGADO' | 'EN_PREPARACION' | 'ENVIADO' | 'ENTREGADO' | 'CANCELADO';
export type MetodoPago = 'NEQUI' | 'DAVIPLATA' | 'BANCOLOMBIA' | 'CONTRA_ENTREGA';

export type ProductoResumen = {
  id: number;
  slug: string;
  nombre: string;
  precio: number;
  categoria: string;
  destacado: boolean;
  activo: boolean;
  imagen: { url: string; alt: string } | null;
  stock: number;
};

export type Variante = { id: number; sku: string; talla: string; stock: number; activo: boolean };

export type Producto = {
  id: number;
  slug: string;
  nombre: string;
  descripcion: string;
  cuidados: string;
  precio: number;
  activo: boolean;
  destacado: boolean;
  categoria: { slug: string; nombre: string };
  imagenes: { url: string; alt: string }[];
  variantes: Variante[];
};

export type Pagina<T, K extends string> = { total: number; pagina: number; porPagina: number } & Record<K, T[]>;

export type Usuario = { id: number; email: string; nombre: string; rol: 'CLIENTE' | 'ADMIN' };

export type LineaCotizada = {
  varianteId: number;
  cantidad: number;
  slug?: string;
  nombre?: string;
  talla?: string;
  imagen?: string | null;
  precio?: number;
  stock?: number;
  disponible: boolean;
  motivo?: 'NO_DISPONIBLE' | 'STOCK_INSUFICIENTE';
};

export type Cotizacion = { lineas: LineaCotizada[]; subtotal: number; envio: number; total: number; faltaParaEnvioGratis: number };

export type Direccion = {
  nombre: string;
  telefono: string;
  departamento: string;
  ciudad: string;
  direccion: string;
  indicaciones?: string;
};

export type Pedido = {
  codigo: string;
  estado: EstadoPedido;
  metodoPago: MetodoPago;
  subtotal: number;
  envio: number;
  total: number;
  direccion: Direccion;
  guia: string | null;
  venceEn: string | null;
  creado: string;
  items: { varianteId: number; nombre: string; talla: string; precioUnitario: number; cantidad: number }[];
  eventos: { de: EstadoPedido | null; a: EstadoPedido; nota: string | null; creado: string }[];
  pagos: { metodo: MetodoPago; estado: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO'; monto: number; referencia: string | null; creado: string }[];
  instrucciones: { titulo: string; pasos: string[]; cuenta?: string } | null;
  cliente?: { id: number; nombre: string; email: string; telefono: string | null };
};

export type PedidoFila = {
  codigo: string;
  estado: EstadoPedido;
  metodoPago: MetodoPago;
  total: number;
  creado: string;
  venceEn?: string | null;
  cliente?: string;
  email?: string;
  ciudad?: string;
};
