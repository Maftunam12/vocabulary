# Install on Windows – very simple, step by step

You only do steps 1–4 once. Takes about 15 minutes.

## Step 1 – Install Node.js (the program that runs the app)
1. Open https://nodejs.org in your browser.
2. Click the big green button that says **LTS** (version 20 or 22) and run the installer.
3. Click **Next** on every screen and keep the default options. Click **Finish**.
4. **Restart your computer** (this avoids most problems).

## Step 2 – Unpack the project
1. Right-click `smart-vocabulary-master.zip` → **Extract All…**
2. Choose a short folder such as `C:\smart-vocab` and click **Extract**.
3. Open the folder. You should see `package.json`, `README.md`, a `src` folder and a `samples` folder.

## Step 3 – Open a Command Prompt inside the folder
1. In File Explorer, click the **address bar** at the top (where the folder path is).
2. Type `cmd` and press **Enter**. A black window opens.
3. Check Node works – type this and press Enter:
   ```
   node -v
   ```
   You should see something like `v20.11.0` (the number must be 20 or higher).

## Step 4 – Install the app's parts (once)
Type this and press Enter. Wait 3–10 minutes; many lines will scroll by. That is normal.
```
npm install
```
When the `C:\smart-vocab>` prompt returns, it is finished.
(Shortcut: you can double-click `install.bat` instead of steps 3–4.)

## Step 5 – Run the self-check (recommended)
```
npm test
```
At the end you should see `passed … 0 failed`. Lines marked `SKIPPED` mean something could not be checked – tell me if you see any after a normal install.
If you see **✘** lines, copy the whole black window text and send it to me.

## Step 6 – Start the app
```
npm run dev
```
Wait for `Ready` / `Local: http://localhost:3000`, then open **http://localhost:3000** in Chrome or Edge.
(Shortcut: double-click `start.bat`.)

The first page can take 10–30 seconds to open the first time.

## Stop the app
Click the black window and press **Ctrl + C**, then **Y**, then Enter.

## Next time
Do only Step 3 (open cmd in the folder) and Step 6 (`npm run dev`).

## Where is my data?
In the folder `data` inside the project (`vocab.db` = words and progress, `uploads` = your uploaded books).
To back up, copy the `data` folder. To start completely fresh, stop the app and delete the `data` folder.

## Problems?
| What you see | What to do |
|---|---|
| `'node' is not recognized` | Restart the computer after installing Node.js, then repeat Step 3. |
| Red errors mentioning `better-sqlite3` or `gyp` during `npm install` | Re-run the Node.js installer and tick **"Automatically install the necessary tools"**, then run `npm install` again. |
| `Port 3000 is already in use` | Run `npm run dev -- -p 3001` and open http://localhost:3001 |
| PowerShell says "running scripts is disabled" | Use the black **cmd** window as in Step 3 (not PowerShell). |
| Page stays white | Wait 30 seconds, refresh. If still white, copy the black window text and send it to me. |
