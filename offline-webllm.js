// On-demand WebLLM runtime, built as its own ES module.
//
// The main app bundle stays small; this file is imported only when the user
// opens the Offline AI model hub or chats with an on-device model. Serving it
// from our own origin (instead of a CDN) is what makes the feature work with
// no internet after the model has been downloaded once.
export * from "@mlc-ai/web-llm";
