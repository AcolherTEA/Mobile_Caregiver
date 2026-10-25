/**
 * Expo Go Android (SDK 57/58) não registra ExpoTopicSubscriptionModule.
 * Qualquer `import 'expo-notifications'` quebra no requireNativeModule.
 * Contorno até o fix upstream (#52182) entrar no pacote publicado.
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "node_modules", "expo-notifications", "build");
const androidMod = path.join(root, "TopicSubscriptionModule.android.js");
const topicJs = path.join(root, "topicSubscription.js");

if (!fs.existsSync(androidMod)) {
  console.warn("[patch-expo-notifications] expo-notifications não instalado; pulando.");
  process.exit(0);
}

fs.writeFileSync(
  androidMod,
  `import { requireOptionalNativeModule } from 'expo';
export default requireOptionalNativeModule('ExpoTopicSubscriptionModule') ?? {
  subscribeToTopicAsync: undefined,
  unsubscribeFromTopicAsync: undefined,
};
`,
);

if (fs.existsSync(topicJs)) {
  let src = fs.readFileSync(topicJs, "utf8");
  src = src.replace(
    /if \(!TopicSubscriptionModule\.subscribeToTopicAsync\)/g,
    "if (!TopicSubscriptionModule?.subscribeToTopicAsync)",
  );
  src = src.replace(
    /if \(!TopicSubscriptionModule\.unsubscribeFromTopicAsync\)/g,
    "if (!TopicSubscriptionModule?.unsubscribeFromTopicAsync)",
  );
  fs.writeFileSync(topicJs, src);
}

console.log("[patch-expo-notifications] TopicSubscriptionModule.android patch aplicado.");
