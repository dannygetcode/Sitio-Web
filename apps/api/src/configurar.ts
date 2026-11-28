import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

/** Middleware común a la app real y a las pruebas de integración. */
export function configurarApp(app: INestApplication, opciones: { swagger?: boolean } = {}) {
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: false } }),
  );
  if (opciones.swagger) {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Lanas de Sali API')
        .setDescription('Catálogo, carrito, pedidos, pagos y panel de administración.')
        .setVersion('1.0')
        .addCookieAuth('lanas_sesion')
        .build(),
    );
    SwaggerModule.setup('api/docs', app, doc);
  }
  return app;
}
