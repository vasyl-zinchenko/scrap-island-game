import { GameServer } from './server'

const port = Number(process.env.PORT ?? 3001)
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('Невірний PORT')
  process.exit(1)
}

const game = new GameServer()
game
  .listen(port)
  .then((actual) => {
    console.log(`Сервер «Острів брухту» слухає :${actual} (ws /ws)`)
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    game.close().then(() => process.exit(0))
  })
}
