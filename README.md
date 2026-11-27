# QRL Stratum TCP Proxy for SRBMiner-MULTI

This is a transparent TCP byte forwarder. It accepts a TCP connection from SRBMiner and forwards bytes unchanged to the configured HeroMiners QRL endpoint. It does not parse, rewrite, decrypt, or authenticate Stratum messages, and it does not terminate TLS.

## Requirements

- Node.js 20 or newer (Node.js 22 recommended)
- npm
- A VPS that can reach `de.qrl.herominers.com:1166`

## Configure and run

```bash
cp .env.example .env
nano .env
npm install
npm run check
sudo npm start
```

Default `.env` values:

```dotenv
REMOTE_HOST=de.qrl.herominers.com
REMOTE_PORT=1166
LOCAL_HOST=0.0.0.0
LOCAL_PORT=443
CONNECT_TIMEOUT_MS=15000
```

If port 443 is already used, choose another unused local port and use that same port in SRBMiner.

## SRBMiner-MULTI example

Replace the wallet and VPS IP. Confirm the algorithm and pool connection options against the current HeroMiners QRL instructions for your miner version.

```bash
SRBMiner-MULTI --algorithm randomx --pool YOUR_VPS_IP:443 --wallet YOUR_QRL_WALLET --password worker01
```

This proxy is raw TCP forwarding. Do not enable a TLS option in SRBMiner unless the upstream pool endpoint and the miner's TLS mode are confirmed to match. The proxy passes TLS bytes through unchanged if TLS is used end-to-end.

## Verify

On the VPS, check upstream reachability:

```bash
nc -vz de.qrl.herominers.com 1166
```

Check that the local listener is active:

```bash
sudo ss -lntp | grep ':443'
```

Start the proxy in the foreground and connect SRBMiner. Expected proxy messages include `client connected` and `upstream connected`. Successful mining still needs to be confirmed in SRBMiner and the pool dashboard by received jobs and accepted shares.

## Firewall

Do not expose an unauthenticated TCP relay to the whole internet. Restrict the listening port to your miner's public IP address in both the VPS provider firewall and UFW. Example (replace the address):

```bash
sudo ufw allow from YOUR_MINER_PUBLIC_IP to any port 443 proto tcp
```

Do not use `ufw allow 443` unless public access is intentional.

## Troubleshooting

- `ECONNREFUSED` or connect timeout: verify upstream hostname/port, DNS, routing, and firewall.
- `ECONNRESET` after upstream connects: the remote endpoint or an intermediary reset the connection; check whether the miner's protocol/TLS setting matches the pool port.
- `EPIPE`: a write was attempted after the other side closed; this implementation uses Node streams' `pipe()` for backpressure and logs socket errors without printing binary payloads.

The original `REMOTE_PASSWORD` variable was removed: the original program never used it. Pool wallet/worker credentials belong in SRBMiner's configuration.
