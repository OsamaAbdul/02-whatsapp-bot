const { spawn } = require('child_process');

function startTunnel() {
  console.log('[Tunnel] Starting persistent localtunnel on port 3000 (subdomain: o2-accounting-bot)...');
  const child = spawn('npx', ['--yes', 'localtunnel', '--port', '3000', '--subdomain', 'o2-accounting-bot'], {
    shell: true,
    stdio: 'inherit'
  });

  child.on('close', (code) => {
    console.log(`[Tunnel] Connection closed (code: ${code}). Auto-reconnecting in 3 seconds...`);
    setTimeout(startTunnel, 3000);
  });

  child.on('error', (err) => {
    console.error('[Tunnel] Error:', err);
    setTimeout(startTunnel, 5000);
  });
}

startTunnel();
