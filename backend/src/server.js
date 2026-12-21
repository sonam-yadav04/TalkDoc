import app from "./app.js";
import { env, assertEnv } from "./config/env.js";
import { startIdleSweeper } from "./services/workSpace.service.js"
import { getVectorRepo } from "./services/vectorStore.service.js";
import { connectMongo } from "./config/database.js"

assertEnv();

if (env.workspaceStore === "mongo") {
  try {
    await connectMongo();
  } catch (error) {
    console.error("Could not connect to MongoDB:", String(error.message).slice(0, 200));
    process.exit(1);
  }
}
startIdleSweeper((workspaceId) => getVectorRepo().deleteWorkspace(workspaceId));

app.listen(env.port, () => {
  console.log(`TalkDoc server running on port ${env.port}`);
});