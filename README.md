# HHD Inventory (phase 1: web app + API + virtual CLI handheld)

## Run locally
    npm install
    ADMIN_USER=admin ADMIN_PASS='choose-a-strong-one' JWT_SECRET='long-random-string' npm start
Open http://localhost:3000. If ADMIN_PASS is unset, a random admin password prints once on first start.

## Virtual HHD from any computer (Node 18+)
    node cli/hhd.js login --server https://YOUR-URL --u admin --p PASSWORD --device store-01
    node cli/hhd.js scan 4006381333931 --qty 2
    node cli/hhd.js shell            # one code per line; "-5 CODE" removes 5
    node cli/hhd.js upload reads.csv # batch like a dock upload (ean,qty per line)
    node cli/hhd.js tail             # live server event log for troubleshooting

## Push to git
    git init && git add . && git commit -m "HHD inventory phase 1"
    git remote add origin git@github.com:YOU/hhd-inventory.git && git push -u origin main

## Host worldwide
Use a Node/Docker host with a persistent disk (Render, Railway, Fly.io). Set ADMIN_USER, ADMIN_PASS, JWT_SECRET, DB_PATH (e.g. /data/data.db). Serve over HTTPS only.

## API for the phase 2 APK
POST /api/login -> token; POST /api/scan {ean,qty,device}; POST /api/upload {device,scans:[{ean,qty,ts}]}; GET /api/stream?token= (SSE).
