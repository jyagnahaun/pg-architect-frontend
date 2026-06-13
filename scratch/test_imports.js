async function run() {
  try {
    console.log('Exports of @ai-sdk/google:');
    const exports = await import('@ai-sdk/google');
    console.log(Object.keys(exports));
  } catch (e) {
    console.error('Failed to import @ai-sdk/google:', e);
  }
}
run();
