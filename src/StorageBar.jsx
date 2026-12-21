import { useEffect, useState } from "react";
import { useAdmin } from "./Admin.jsx";
import { fetchStorageUsed } from "./api.js";
import { useText } from "./i18n.js";

const GIGABYTE = 1e9;
const FREE_GIGABYTES = 10; // Cloudflare R2; after this it charges per GB, uploads keep working
const WARN_FROM = 0.8;

// Shows the admin how much of the free storage is used. page: measures again when it changes.
export default function StorageBar({ page }) {
  const text = useText().storage;
  const { token, setToken } = useAdmin();
  const [bytes, setBytes] = useState(null);

  useEffect(() => {
    if (!token) {
      setBytes(null);
      return;
    }
    let current = true;
    fetchStorageUsed(token)
      .then((used) => current && setBytes(used))
      .catch((error) => {
        if (current && error.status === 401) setToken(""); // the login expired
      });
    return () => {
      current = false;
    };
    // setToken only changes state, so it is safe to leave out.
  }, [token, page]);

  if (!token || bytes === null) return null;
  const used = bytes / GIGABYTE;
  const part = used / FREE_GIGABYTES;
  const level = part >= 1 ? "over" : part >= WARN_FROM ? "near" : "fine";
  return (
    <div className={`storage ${level}`}>
      <p id="storage-label">{text.used(used, FREE_GIGABYTES)}</p>
      <meter aria-labelledby="storage-label" min="0" max="1" value={Math.min(part, 1)} />
      {level !== "fine" && <p role="alert">{text[level]}</p>}
    </div>
  );
}
