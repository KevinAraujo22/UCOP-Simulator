import { hasWebBuild, server } from './app';
import { PORT, WEB_DIST } from './config';
import { db } from './db';
import { fatal, startDesktopExtras, stopDesktopExtras } from './launcher';

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    fatal(`A porta ${PORT} já está em uso — o UCOP já está aberto? Feche a outra janela ou defina UCOP_PORT.`);
  } else {
    fatal(`Não foi possível iniciar o servidor: ${err.message}`);
  }
});

function start(): void {
  server.listen(PORT, () => {
    console.log(`[ucop] servidor ouvindo em http://localhost:${PORT}`);
    console.log(
      hasWebBuild
        ? `[ucop] servindo o front-end compilado de ${WEB_DIST}`
        : '[ucop] front-end compilado não encontrado — use o Vite (npm run dev) para o front-end',
    );
    startDesktopExtras(PORT);
  });
}

// Só abre a porta com o banco pronto.
db.ready().then(start, (err: Error) => fatal(`Não foi possível abrir o banco de dados: ${err.message}`));

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    stopDesktopExtras();
    process.exit(0);
  });
}
process.on('exit', stopDesktopExtras);
