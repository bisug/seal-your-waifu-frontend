export async function bootLegacyApp(): Promise<void> {
  const mod = await import("./app.js");
  await mod.bootLegacyApp();
}
