import { useEffect, useRef, useState } from "react";
import { useAdmin } from "./Admin.jsx";
import { BadCodeError, changeMessage, fetchMessages, sendMessage } from "./api.js";
import { useText } from "./i18n.js";
import { load, save } from "./storage.js";

function MessageForm({ onSent }) {
  const text = useText();
  const [name, setName] = useState(() => load("name"));
  const [message, setMessage] = useState("");
  const [code, setCode] = useState(() => load("code"));
  const [askForCode, setAskForCode] = useState(() => !load("code"));
  const [status, setStatus] = useState("idle");
  // Kept until the message is sent, so trying again cannot post it twice.
  const id = useRef(crypto.randomUUID());

  async function submit(e) {
    e.preventDefault();
    const details = { guest_name: name.trim(), message: message.trim() };
    if (!details.guest_name || !details.message) return;
    setStatus("sending");
    try {
      await sendMessage({ id: id.current, ...details }, code.trim());
      save("name", details.guest_name);
      save("code", code.trim());
      setAskForCode(false);
      id.current = crypto.randomUUID();
      setMessage("");
      setStatus("sent");
      onSent();
    } catch (error) {
      const badCode = error instanceof BadCodeError;
      if (badCode) setAskForCode(true);
      setStatus(badCode ? "badCode" : "failed");
    }
  }

  return (
    <form onSubmit={submit}>
      <label>
        {text.yourName}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="name"
          required
        />
      </label>
      <label>
        {text.messages.yours}
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={1000}
          rows={4}
          required
        />
      </label>
      {askForCode && (
        <label>
          {text.uploadCode}
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoCapitalize="none"
            autoComplete="off"
            required
          />
        </label>
      )}
      {status === "badCode" && <p role="alert">{text.badCode}</p>}
      {status === "failed" && <p role="alert">{text.messages.failed}</p>}
      <p role="status" className="thanks">
        {status === "sent" && text.messages.sent}
      </p>
      <button type="submit" disabled={status === "sending"}>
        {text.messages.send}
      </button>
    </form>
  );
}

export default function Messages() {
  const text = useText();
  const { token, setToken } = useAdmin();
  const [messages, setMessages] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [failed, setFailed] = useState(false);

  async function loadPage(from) {
    setFailed(false);
    try {
      const page = await fetchMessages(from);
      setMessages((current) => (from ? [...current, ...page.messages] : page.messages));
      setCursor(page.cursor);
    } catch {
      setFailed(true);
    }
  }

  useEffect(() => {
    loadPage(null);
  }, []);

  async function setRemoved(id, removed) {
    try {
      await changeMessage({ action: removed ? "remove" : "restore", id }, token);
      setMessages((all) => all.map((item) => (item.id === id ? { ...item, removed } : item)));
    } catch (error) {
      if (error.status === 401) setToken("");
      window.alert(text.admin.actionFailed);
    }
  }

  return (
    <section className="messages">
      <h2>{text.messages.title}</h2>
      <MessageForm onSent={() => loadPage(null)} />
      <ul>
        {messages.map((item) => (
          <li key={item.id}>
            <blockquote className={item.removed ? "removed" : undefined}>{item.message}</blockquote>
            <p>{item.guest_name}</p>
            {token && (
              <button
                type="button"
                className="small"
                onClick={() => setRemoved(item.id, !item.removed)}
              >
                {item.removed ? text.admin.restore : text.admin.remove}
              </button>
            )}
          </li>
        ))}
      </ul>
      {failed && <p role="alert">{text.messages.loadFailed}</p>}
      {(cursor || failed) && (
        <button type="button" className="small" onClick={() => loadPage(cursor)}>
          {failed ? text.tryAgain : text.loadMore}
        </button>
      )}
    </section>
  );
}
