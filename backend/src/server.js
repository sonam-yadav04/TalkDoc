import app from "./app.js";
import { env, assertEnv } from "./config/env.js";

assertEnv();

app.listen(env.port, () => {
  console.log(`TalkDoc server running on port ${env.port}`);
});