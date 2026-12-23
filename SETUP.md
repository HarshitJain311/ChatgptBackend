# ChatGPT Backend setup

1. Copy `.env.example` to `.env`.
2. Fill in `MONGO_URL`, `OPENROUTER_API_KEY`, and `REDIS_URL` with your own values.
3. Generate a JWT secret with:

   `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`

4. Paste the generated value into `JWT_SECRET`. Do not commit `.env`.
5. Install dependencies with `npm install`.
6. Start the API with `npm run dev` (development) or `npm start`.

`TOKEN_LIMIT` is the configured token threshold. `TOKEN_WINDOW_SECONDS` controls the Redis usage-key expiry window. The current middleware checks the accumulated usage before a request and records actual provider usage after the response; because actual token usage is only known after the provider responds, a single request can exceed the remaining allowance.
