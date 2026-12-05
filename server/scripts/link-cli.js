// Phase 1: link a WhatsApp account from the terminal and keep the login in server/.auth/<name>.
//   npm run cli:link                 -> .auth/cli
//   npm run cli:link -- --auth test  -> .auth/test
//   npm run cli:link -- --logout     -> unlink and delete the saved login
import { connectCli, parseArgs } from './_cli.js';

const { flags } = parseArgs();
const conn = await connectCli({ authName: flags.auth || 'cli' });
console.log(`\nLinked: ${conn.sock.user?.id}`);
if (flags.logout) {
  await conn.logout();
  console.log('Logged out and deleted the saved login.');
} else {
  console.log('Login saved. You can now run `npm run cli:send` or `npm run cli:capture`.');
  await conn.close();
}
setTimeout(() => process.exit(0), 500);
