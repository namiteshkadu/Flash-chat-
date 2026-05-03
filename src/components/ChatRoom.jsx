import React, { useEffect, useRef, useState } from "react";
import {
  collection, addDoc, serverTimestamp,
  onSnapshot, query, orderBy, limit,
  doc, setDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import styles from "./ChatRoom.module.css";
import Navbar from "./Navbar";

const EMOJIS = ["❤️", "😂", "😮", "😢", "👍", "🔥"];

export default function ChatRoom() {
  const { currentUser } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [reactionPicker, setReactionPicker] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!currentUser) return;
    const presenceRef = doc(db, "presence", currentUser.uid);

    setDoc(presenceRef, {
      uid: currentUser.uid,
      displayName: currentUser.displayName || "Anonymous",
      online: true,
      lastSeen: serverTimestamp(),
    });

    const unsub = onSnapshot(collection(db, "presence"), (snapshot) => {
      const users = snapshot.docs.map((d) => d.data()).filter((u) => u.online);
      setOnlineUsers(users);
    });

    const goOffline = () => {
      setDoc(presenceRef, { online: false, lastSeen: serverTimestamp() }, { merge: true });
    };

    window.addEventListener("beforeunload", goOffline);

    return () => {
      unsub();
      window.removeEventListener("beforeunload", goOffline);
      goOffline();
    };
  }, [currentUser]);

  useEffect(() => {
    const q = query(collection(db, "messages"), orderBy("createdAt", "asc"), limit(100));
    const unsub = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });
    return unsub;
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      await addDoc(collection(db, "messages"), {
        text: text.trim(),
        createdAt: serverTimestamp(),
        uid: currentUser.uid,
        displayName: currentUser.displayName || "Anonymous",
        type: "text",
        reactions: {},
      });
      setText("");
    } catch (err) {
      console.error(err);
    }
    setSending(false);
  }

  async function toggleReaction(msgId, emoji) {
    const msgRef = doc(db, "messages", msgId);
    const msg = messages.find((m) => m.id === msgId);
    const reactions = msg.reactions || {};
    const users = reactions[emoji] || [];
    const updated = users.includes(currentUser.uid)
      ? users.filter((u) => u !== currentUser.uid)
      : [...users, currentUser.uid];

    await setDoc(msgRef, { reactions: { ...reactions, [emoji]: updated } }, { merge: true });
    setReactionPicker(null);
  }

  function getInitials(name) {
    if (!name) return "?";
    return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  }

  function formatTime(ts) {
    if (!ts) return "";
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  const grouped = messages.map((msg, i) => {
    const prev = messages[i - 1];
    return { ...msg, isChained: prev && prev.uid === msg.uid };
  });

  return (
    <div className={styles.layout}>
      <Navbar />
      <div className={styles.appBody}>
        <div className={styles.sidebar}>
          <h3 className={styles.sidebarTitle}>Online — {onlineUsers.length}</h3>
          {onlineUsers.map((u) => (
            <div key={u.uid} className={styles.onlineUser}>
              <div className={styles.onlineAvatar}>{getInitials(u.displayName)}</div>
              <span className={styles.onlineName}>{u.displayName}</span>
              <span className={styles.onlineDot} />
            </div>
          ))}
        </div>

        <div className={styles.chatContainer}>
          <div className={styles.header}>
            <div className={styles.roomInfo}>
              <span className={styles.headerDot} />
              <div>
                <h2 className={styles.roomName}># general</h2>
                <p className={styles.roomDesc}>{onlineUsers.length} online now</p>
              </div>
            </div>
          </div>

          <div className={styles.messages}>
            {grouped.length === 0 && (
              <div className={styles.emptyState}>
                <span className={styles.emptyIcon}>⚡</span>
                <p>No messages yet. Say hello!</p>
              </div>
            )}

            {grouped.map((msg) => {
              const isOwn = msg.uid === currentUser.uid;
              const reactions = msg.reactions || {};

              return (
                <div
                  key={msg.id}
                  className={`${styles.messageRow} ${isOwn ? styles.own : styles.other} ${msg.isChained ? styles.chained : ""}`}
                >
                  {!isOwn && !msg.isChained && (
                    <div className={styles.avatar}>{getInitials(msg.displayName)}</div>
                  )}
                  {!isOwn && msg.isChained && <div className={styles.avatarSpacer} />}

                  <div className={styles.bubbleWrap}>
                    <div className={styles.bubble}>
                      {!isOwn && !msg.isChained && (
                        <span className={styles.sender}>{msg.displayName}</span>
                      )}
                      <p className={styles.msgText}>{msg.text}</p>
                      <span className={styles.time}>{formatTime(msg.createdAt)}</span>
                    </div>

                    {Object.entries(reactions).filter(([, u]) => u.length > 0).length > 0 && (
                      <div className={styles.reactionsRow}>
                        {Object.entries(reactions)
                          .filter(([, u]) => u.length > 0)
                          .map(([emoji, u]) => (
                            <button
                              key={emoji}
                              className={`${styles.reactionBadge} ${u.includes(currentUser.uid) ? styles.reactionOwn : ""}`}
                              onClick={() => toggleReaction(msg.id, emoji)}
                            >
                              {emoji} {u.length}
                            </button>
                          ))}
                      </div>
                    )}

                    <button
                      className={styles.emojiTrigger}
                      onClick={() => setReactionPicker(reactionPicker === msg.id ? null : msg.id)}
                    >
                      😊
                    </button>

                    {reactionPicker === msg.id && (
                      <div className={`${styles.emojiPicker} ${isOwn ? styles.emojiPickerLeft : ""}`}>
                        {EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            className={styles.emojiBtn}
                            onClick={() => toggleReaction(msg.id, emoji)}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <form className={styles.inputBar} onSubmit={sendMessage}>
            <input
              className={styles.input}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type a message..."
              maxLength={500}
              autoComplete="off"
            />
            <button type="submit" className={styles.sendBtn} disabled={sending || !text.trim()}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M22 2L11 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M22 2L15 22L11 13L2 9L22 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}