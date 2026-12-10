# RFID Inventory (HHD web app, API and virtual handheld CLI)

## Run locally
    npm install
    ADMIN_USER=admin ADMIN_PASS='choose-a-strong-one' JWT_SECRET='long-random-string' npm start
Open http://localhost:3000. Optional: AUTO_APPROVE=1 approves every new device (test phase only).

## Command line (Node 18+). `npm link` once, then use `hhd` or `rfid`
    hhd                         full-screen menu (same as rfid / RFID.bat)
    hhd login --server https://YOUR-URL --u admin     (password is asked, not typed in the command)
    hhd scan 4006381333931 --qty 5 --in --ref PO-1 --name "USB Cable" --category Electronics --sub Accessories
    hhd scan 4006381333931 --out --qty 2 --ref INV-9
    hhd shell                   fast scanning loop (:in :out :adjust :ref TEXT :q)
    hhd stock usb --low         hhd item CODE --reorder 10 --location "Shelf A1"
    hhd dash | devices | whoami | health | tail --level warn
    hhd upload reads.csv        header optional: ean,qty,mode,ref,name,category,subcategory,colour,size,location
    hhd manifests | manifest PO-9 | manifest new PO-9 list.csv [--out] [--title T]
    hhd manifest close|reopen|delete|export PO-9        hhd shell --manifest PO-9   (scan against it, with live progress)
    hhd review | review done | review approve|reject ID | review edit ID --code C --qty N
    hhd device [--name NEW]     show or rename this computer's device (menu option [d] does the same)
    hhd sync | queue            offline queue (scans are kept on the computer if the server is unreachable)
    tagprint print 4006381333931 --count 5 --name "USB Cable" --html labels.html   (simulated RFID tag printer: SGTIN-96 EPCs, unique serials, print log)
    tagprint decode 3074257BF7194E4000001A85 | encode GTIN SERIAL | status | log
Add --json for scripts. Exit codes: 0 ok, 1 error, 2 network, 3 rejected (for example device waiting for approval), 4 queued offline.

## Push to git, host on Render
    git add -A && git commit -m "update" && git push origin main
Render: Docker runtime, disk mounted at /data, env ADMIN_USER, ADMIN_PASS, JWT_SECRET, DB_PATH=/data/data.db. Use HTTPS only.
