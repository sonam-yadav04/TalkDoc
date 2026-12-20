import app from "./app.js";
import { env, assertEnv } from "./config/env.js";
import  {startIdleSweeper} from "./services/workSpace.service.js"
import { getVectorRepo } from "./services/vectorStore.service.js";

assertEnv();

startIdleSweeper((workspaceId) => getVectorRepo().deleteWorkspace(workspaceId));

app.listen(env.port, () => {
  console.log(`TalkDoc server running on port ${env.port}`);
});