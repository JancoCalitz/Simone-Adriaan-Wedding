import { createContext, useContext, useRef, useState } from "react";
import { logIn } from "./api.js";
import { useText } from "./i18n.js";
import { LockIcon } from "./icons.jsx";

// token is "" for guests. The Worker checks it on every admin request, so
// showing or hiding buttons here is only for convenience, not security.
export const AdminContext = createContext({ token: "", setToken: () => {} });
export const useAdmin = () => useContext(AdminContext);

export function AdminControl() {
  const text = useText().admin;
  const { cancel } = useText();
  const { token, setToken } = useAdmin();
  const dialog = useRef(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      setToken(await logIn(form.elements.code.value.trim()));
      form.reset();
      dialog.current.close();
    } catch ({ status }) {
      setError({ 401: text.badCode, 429: text.tooMany }[status] ?? text.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="small"
        onClick={() => (token ? setToken("") : dialog.current.showModal())}
      >
        <LockIcon />
        {token ? text.logOut : text.open}
      </button>
      <dialog ref={dialog} className="login" aria-labelledby="login-title">
        <h2 id="login-title">{text.title}</h2>
        <form onSubmit={submit}>
          <label>
            {text.code}
            <input name="code" type="password" autoComplete="current-password" required />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="login-buttons">
            <button type="button" className="small" onClick={() => dialog.current.close()}>
              {cancel}
            </button>
            <button type="submit" disabled={busy}>
              {text.logIn}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
