// Cross-check: Ruby VaultCryptoService <-> browser Web Crypto (vault.js) interoperability.
// Usage: node test/crypto_interop.mjs <password> <salt_b64> <ruby_cipher_b64> <ruby_iv_b64>
import { webcrypto } from "node:crypto";
globalThis.crypto ??= webcrypto;
globalThis.btoa ??= (s) => Buffer.from(s, "binary").toString("base64");
globalThis.atob ??= (s) => Buffer.from(s, "base64").toString("binary");

const { deriveVaultKey, decryptJSON, encryptJSON, exportVaultKeyBase64 } = await import("../public/vela/vault.js");
const [password, salt, cipher, iv] = process.argv.slice(2);

const key = await deriveVaultKey(password, salt);
const fromRuby = await decryptJSON(key, cipher, iv);
const toRuby = await encryptJSON(key, { title: "JS yazdı", body: "tarayıcıdan" });
console.log(JSON.stringify({ fromRuby, toRuby, keyB64: await exportVaultKeyBase64(key) }));
