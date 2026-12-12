const Vault = (() => {
  const encoder = new TextEncoder();
  function b64(bytes) {
    let s = "";
    for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
    return btoa(s);
  }
  const decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function derive(
    password,
    salt = b64(crypto.getRandomValues(new Uint8Array(16))),
  ) {
    if (password.length < 10) throw Error("口令至少需要 10 个字符");
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(password),
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    return {
      salt,
      key: await crypto.subtle.deriveKey(
        {
          name: "PBKDF2",
          salt: decode(salt),
          iterations: 600000,
          hash: "SHA-256",
        },
        key,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
      ),
    };
  }
  async function seal(text, session) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      session.key,
      encoder.encode(text),
    );
    return { encrypted: 2, salt: session.salt, iv: b64(iv), body: b64(bytes) };
  }
  async function open(blob, session) {
    if (blob.encrypted !== 2) throw Error("版本错误");
    return new TextDecoder().decode(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: decode(blob.iv) },
        session.key,
        decode(blob.body),
      ),
    );
  }
  return { derive, seal, open };
})();
if (typeof module !== "undefined") module.exports = Vault;
