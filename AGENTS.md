# Kost Tiga A Development and Deployment SOP (ASD-STE100)

## Documentation and Chat Standard
Write all chat responses, Standard Operating Procedures (SOP), and technical procedures in accordance with ASD-STE100 (Simplified Technical English).
Use the active voice, imperative verbs, approved unambiguous words, and short sentences (maximum 20 words for instructions).

## Deployment Procedure (3-Stage SOP)
Apply this 3-stage procedure to all feature additions, bug fixes, and content updates on the website or dashboard.

### Stage 1: Test and Verify Locally
1. Modify the source code according to the user requirements.
2. Run the dashboard linter:
   `npm --prefix dashboard run lint`
3. Build the dashboard production files:
   `npm run dashboard:build`
4. Run the automated test suite:
   `npm test`
5. Check the local server response at `http://localhost:3000`.

### Stage 2: Report Results and Wait for Approval
> **CAUTION:** Do not run `deploy.ps1` or push Git commits before the user gives explicit approval.

1. Send a short report of the code changes and local test results to the user.
2. Wait until the user sends an explicit approval command (for example: `"deploy"`, `"approved"`, or `"lanjutkan"`).

### Stage 3: Deploy to the Production VPS
Do not deploy production releases to Backup VPS.

1. Commit all verified changes to the active Git branch.
2. Run the deployment script from the workspace root:
   `pwsh -NoProfile -Command "Set-Location 'kost-tiga-a.web.id'; .\deploy.ps1 -Message '<commit message>'"`
3. Monitor the dashboard build and Git push to the `origin` and `personal` remotes.
4. Make sure the file transfer completes on Primary VPS (`162.35.43.69`).
5. Make sure PM2 restarts `kost-tiga-a` and `dashboard-kost` on Primary VPS.
6. Check `https://kost-tiga-a.web.id/` and `https://kost-tiga-a.web.id/dashboard/` to confirm that the production site is online.
