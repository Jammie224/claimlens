# Deploying ClaimLens

This setup is for one Docker host behind one HTTPS reverse proxy. It uses SQLite on a persistent volume. Keep the container private and send traffic through the proxy.

1. Copy `.env.example` to `.env` on the server. Run the command below twice and use a different output for each of `SESSION_SECRET` and `SETUP_KEY`. Keep both out of Git. The local app does not require these values.
2. Run `docker compose up -d --build`. The web service listens on the host at `127.0.0.1:8080`. For a managed container host, build the Dockerfile, set the two secrets in the platform settings and mount a writable persistent disk at `/app/database` for the node user. Keep one replica.
3. Point the HTTPS proxy at port 8080. Have it overwrite forwarded headers with the actual client IP and protocol, including `X-Forwarded-Proto: https`. Production cookies require HTTPS. Use `/health` as the health check.
4. Open the HTTPS URL. Enter the setup key and choose your own admin username and password. Add reviewer accounts under Team. No existing accounts or sample databases are copied into the image.
5. To try the sample CSV files, open Import CSV and select both files from `data/`. This loads claims 5 through 8. Use the full local setup for all eight sample claims.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Keep the same session secret across restarts to preserve signed sessions. Rotating it signs everyone out. Keep the setup key configured even after registration. The setup route closes after the first account is created.

Stop the service before copying the full database volume for a consistent backup. It includes accounts, sessions, claims, reviews and earlier notes. Keep backups private. Deleting a claim leaves its activity history in place.

The workflow in `.github/workflows/test.yml` tests the code and builds the image. It does not publish an image or deploy a service.
