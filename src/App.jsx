import {
    useState,
    useEffect,
    useLayoutEffect,
    useContext,
    createContext,
    useRef,
    useCallback,
    useMemo
} from "react";
import axios from "axios";

const appName = "S'Post ";
const API_BASE_URL = "https://s-post-server.vercel.app/api";

const endpoints = {
    makePost: `${API_BASE_URL}/post/make`,
    likePost: `${API_BASE_URL}/post/like`,
    loadPost: `${API_BASE_URL}/post/load`,
    homePage: API_BASE_URL.replace("api", ""),
    copyPost: `${API_BASE_URL}/post/single`
};

const timerDelay = 200;
const blurDislikes = 100;
const maxPostContentLength = 100000;
const maxAuthorName = 30;
const maxContentToShow = 300;
const postLoadLimit = 20;
const scrollLap = 50;

/* ---------------- Helpers ---------------- */

const sanitizeText = (str = "") =>
    String(str)
        .replace(/\u0000/g, "")
        .replace(/<[^>]*>?/gm, "")
        .trimStart();

const scrolledEnd = ele => {
    if (!ele) return false;
    return (
        ele.scrollTop + ele.clientHeight >= ele.scrollHeight - scrollLap ||
        ele.scrollHeight - scrollLap <= ele.clientHeight
    );
};

function formatTime(timestamp) {
    const date = new Date(parseInt(timestamp, 10));
    if (Number.isNaN(date.getTime())) return "";
    const now = new Date();

    const diffSeconds = Math.floor((now - date) / 1000);
    const diffMinutes = Math.floor(diffSeconds / 60);
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (date.toDateString() === now.toDateString()) {
        if (diffMinutes < 1) return "Now";
        if (diffMinutes < 60) return `${diffMinutes}min`;
        const hours = date.getHours();
        const minutes = date.getMinutes();
        const period = hours < 12 ? "am" : "pm";
        const formattedHours = hours % 12 === 0 ? 12 : hours % 12;
        const formattedMinutes = minutes.toString().padStart(2, "0");
        return `${formattedHours}:${formattedMinutes}${period}`;
    }

    if (diffDays < 7) {
        const days = [
            "Sunday",
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday"
        ];
        return days[date.getDay()];
    }

    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const period = hours < 12 ? "am" : "pm";
    const formattedHours = hours % 12 === 0 ? 12 : hours % 12;
    const formattedMinutes = minutes.toString().padStart(2, "0");
    return `${day}/${month}/${year} ${formattedHours}:${formattedMinutes}${period}`;
}

const shortenText = (text, length = 30) => {
    const clean = text || "";
    return {
        text: clean.length >= length ? `${clean.slice(0, length)} ...` : clean,
        isShorten: clean.length >= length
    };
};

const getAuthorName = () => {
    let authorName = localStorage.getItem("authorName") || "";
    authorName = sanitizeText(authorName).slice(0, maxAuthorName);
    return authorName;
};

const isValidImageSrc = src => {
    if (!src || src === "undefined") return false;
    return (
        src.startsWith("blob:") ||
        src.startsWith("http://") ||
        src.startsWith("https://") ||
        src.startsWith("/")
    );
};

/* ---------------- Context ---------------- */

const currentBarContext = createContext();

/* ---------------- Injected CSS ---------------- */

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

.sp-app * { box-sizing: border-box; }

.sp-app {
    --bg: #070a10;
    --bg-2: #0d121d;
    --card: #111827;
    --card-2: #172033;
    --border: rgba(255,255,255,0.09);
    --border-strong: rgba(255,255,255,0.18);
    --text: #eef2fb;
    --text-dim: #9aa6bd;
    --text-faint: #6b7790;
    --accent: #6c8cff;
    --accent-2: #a855f7;
    --accent-soft: rgba(108,140,255,0.15);
    --like: #ff5c7a;
    --danger: #ef4444;
    --radius: 16px;
    --radius-sm: 11px;
    --shadow: 0 14px 38px -18px rgba(0,0,0,0.9);

    font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    height: 100dvh;
    display: flex;
    flex-direction: column;
    align-items: center;
    background:
        radial-gradient(900px 520px at 10% -10%, rgba(108,140,255,0.17), transparent 60%),
        radial-gradient(800px 460px at 100% 0%, rgba(168,85,247,0.14), transparent 55%),
        var(--bg);
    color: var(--text);
    -webkit-font-smoothing: antialiased;
    overflow: hidden;
}

.sp-shell {
    width: 100%;
    height: 100%;
    max-width: 1720px;
    display: flex;
    flex-direction: column;
    padding: 0 clamp(12px, 2.5vw, 32px);
}

/* ---------- Header ---------- */
.sp-header {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 14px 4px;
    border-bottom: 1px solid var(--border);
    background: linear-gradient(to bottom, rgba(7,10,16,0.97), rgba(7,10,16,0.75));
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    z-index: 20;
}

.sp-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}

.sp-logo {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: linear-gradient(135deg, var(--accent), var(--accent-2));
    display: grid;
    place-items: center;
    font-weight: 800;
    font-size: 1rem;
    color: #fff;
    box-shadow: 0 8px 22px -10px rgba(108,140,255,0.95);
    flex: 0 0 auto;
}

.sp-appName {
    font-weight: 800;
    font-size: clamp(1.1rem, 2vw, 1.45rem);
    letter-spacing: 0.3px;
    background: linear-gradient(90deg, #9db4ff, var(--accent-2));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    white-space: nowrap;
}

.sp-navs {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
}

.sp-nav {
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-dim);
    padding: 8px 16px;
    border-radius: 999px;
    font-size: 0.84rem;
    font-weight: 600;
    letter-spacing: 0.2px;
    transition: all .18s ease;
    cursor: pointer;
    white-space: nowrap;
}
.sp-nav:hover {
    color: var(--text);
    border-color: var(--border-strong);
    background: var(--bg-2);
}
.sp-nav.active-nav {
    color: #fff;
    background: linear-gradient(135deg, var(--accent), var(--accent-2));
    border-color: transparent;
    box-shadow: 0 6px 18px -8px rgba(108,140,255,0.95);
}
.sp-nav:focus-visible,
.sp-copy:focus-visible,
.sp-likes:focus-visible,
.sp-dislikes:focus-visible,
.sp-postBtn:focus-visible,
.sp-loading-btn:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}

/* ---------- Main / Bars ---------- */
.sp-main {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    display: flex;
    flex-direction: column;
    padding-top: 12px;
}

.sp-bar {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
}

.sp-bar-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 4px;
    flex: 0 0 auto;
}

.sp-title {
    margin: 0;
    font-size: clamp(1rem, 1.6vw, 1.2rem);
    font-weight: 700;
    color: var(--text);
    letter-spacing: 0.2px;
}

.sp-subtitle {
    font-size: 0.78rem;
    color: var(--text-faint);
    font-weight: 500;
}

/* ---------- Posts Grid (1 / 2 / 3 columns) ---------- */
.sp-posts {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    overflow-y: auto;
    padding: 4px 6px 96px 4px;
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    align-items: start;
    scrollbar-width: thin;
    scrollbar-color: var(--border-strong) transparent;
}
.sp-posts::-webkit-scrollbar { width: 8px; }
.sp-posts::-webkit-scrollbar-thumb {
    background: var(--border-strong);
    border-radius: 999px;
}

@media (min-width: 768px) {
    .sp-posts {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
    }
}
@media (min-width: 1400px) {
    .sp-posts {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}

/* ---------- Post Card ---------- */
.sp-post {
    width: 100%;
    background: linear-gradient(180deg, var(--card), var(--bg-2));
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 16px;
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    opacity: 0;
    transform: translateY(10px);
    animation: spPostIn .28s ease forwards;
    transition: border-color .18s ease, transform .18s ease;
}
.sp-post:hover {
    border-color: var(--border-strong);
    transform: translateY(-2px);
}
.sp-post.blured { filter: blur(10px); }

@keyframes spPostIn {
    to { opacity: 1; transform: translateY(0); }
}

.sp-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
}

.sp-author-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}

.sp-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: linear-gradient(135deg, rgba(108,140,255,0.35), rgba(168,85,247,0.35));
    border: 1px solid var(--border-strong);
    display: grid;
    place-items: center;
    font-size: 0.78rem;
    font-weight: 800;
    color: #fff;
    flex: 0 0 auto;
    text-transform: uppercase;
}

.sp-author {
    font-weight: 700;
    font-size: 0.92rem;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.sp-copy {
    border: none;
    background: var(--accent-soft);
    color: #a9bcff;
    font-size: 0.72rem;
    font-weight: 600;
    padding: 5px 10px;
    border-radius: 999px;
    cursor: pointer;
    transition: background .18s ease;
    flex: 0 0 auto;
}
.sp-copy:hover { background: rgba(108,140,255,0.28); }

.sp-media {
    width: 100%;
    border-radius: var(--radius-sm);
    overflow: hidden;
    background: var(--card-2);
    aspect-ratio: 16 / 9;
    max-height: 420px;
}
.sp-media .image {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: inherit;
}
.sp-media .loading-image { opacity: .55; filter: blur(2px); }
.sp-media .error-image { opacity: .35; }

.sp-content {
    font-size: 0.92rem;
    line-height: 1.65;
    color: var(--text);
    white-space: pre-wrap;
    word-break: break-word;
    overflow-wrap: anywhere;
    cursor: pointer;
    padding: 11px 12px;
    border-radius: var(--radius-sm);
    background: rgba(0,0,0,0.24);
    border: 1px solid rgba(255,255,255,0.04);
    transition: background .18s ease;
}
.sp-content:hover { background: rgba(0,0,0,0.34); }

.sp-feet {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 10px;
    border-top: 1px solid var(--border);
    margin-top: auto;
}
.sp-date {
    font-size: 0.72rem;
    color: var(--text-faint);
    white-space: nowrap;
}
.sp-reactions {
    display: flex;
    gap: 8px;
    flex: 0 0 auto;
}
.sp-likes,
.sp-dislikes {
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-dim);
    font-size: 0.78rem;
    font-weight: 600;
    padding: 6px 12px;
    border-radius: 999px;
    cursor: pointer;
    transition: all .18s ease;
    white-space: nowrap;
}
.sp-likes:hover {
    color: var(--like);
    border-color: rgba(255,92,122,0.55);
    background: rgba(255,92,122,0.12);
}
.sp-dislikes:hover {
    color: var(--text);
    border-color: var(--border-strong);
    background: var(--bg-2);
}

/* ---------- Shimmer Skeleton ---------- */
.sp-skeleton {
    width: 100%;
    background: linear-gradient(180deg, var(--card), var(--bg-2));
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    overflow: hidden;
    position: relative;
}
.sp-skeleton::after {
    content: "";
    position: absolute;
    inset: 0;
    transform: translateX(-100%);
    background: linear-gradient(
        90deg,
        transparent,
        rgba(255,255,255,0.07),
        transparent
    );
    animation: spShimmer 1.35s infinite;
}
@keyframes spShimmer {
    100% { transform: translateX(100%); }
}
.sp-sk-row { display: flex; align-items: center; gap: 10px; }
.sp-sk-line {
    height: 12px;
    border-radius: 999px;
    background: rgba(255,255,255,0.08);
}
.sp-sk-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: rgba(255,255,255,0.09);
    flex: 0 0 auto;
}
.sp-sk-media {
    width: 100%;
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-sm);
    background: rgba(255,255,255,0.07);
}
.sp-sk-w40 { width: 40%; }
.sp-sk-w60 { width: 60%; }
.sp-sk-w80 { width: 80%; }
.sp-sk-w25 { width: 25%; }

/* ---------- Load More / Infinite Sentinel ---------- */
.sp-loading-btn {
    align-self: center;
    border: 1px solid var(--border-strong);
    background: var(--bg-2);
    color: var(--text);
    font-size: 0.84rem;
    font-weight: 600;
    padding: 10px 24px;
    border-radius: 999px;
    cursor: pointer;
    transition: all .18s ease;
    flex: 0 0 auto;
}
.sp-loading-btn:hover {
    border-color: var(--accent);
    color: var(--accent);
    background: var(--accent-soft);
}
.sp-loading-btn.inactive {
    opacity: .55;
    pointer-events: none;
}

.sp-end {
    grid-column: 1 / -1;
    text-align: center;
    font-size: 0.8rem;
    color: var(--text-faint);
    padding: 14px 0 6px;
}

/* ---------- Empty State ---------- */
.sp-empty {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 64px 16px;
    color: var(--text-dim);
    font-weight: 600;
    font-size: 0.92rem;
    text-align: center;
}

/* ---------- Composer ---------- */
.sp-composer-wrap {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    padding: 4px 4px 32px;
    display: flex;
    justify-content: center;
}
.sp-composer-box {
    width: 100%;
    max-width: 780px;
    height: fit-content;
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: linear-gradient(180deg, var(--card), var(--bg-2));
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: clamp(14px, 2vw, 22px);
    box-shadow: var(--shadow);
}

.sp-composer, .sp-authorInput {
    width: 100%;
    border: 1px solid var(--border);
    background: var(--card-2);
    color: var(--text);
    border-radius: var(--radius-sm);
    padding: 14px;
    font-size: 0.94rem;
    line-height: 1.6;
    font-family: inherit;
    outline: none;
    transition: border-color .18s ease, box-shadow .18s ease;
}
.sp-composer {
    min-height: 110px;
    resize: vertical;
}
.sp-composer::placeholder,
.sp-authorInput::placeholder { color: var(--text-faint); }
.sp-composer:focus,
.sp-authorInput:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
}
.sp-composer.invalid,
.sp-authorInput.invalid {
    border-color: var(--danger);
    box-shadow: 0 0 0 3px rgba(239,68,68,0.18);
}

.sp-counter {
    align-self: flex-end;
    font-size: 0.74rem;
    font-weight: 600;
    color: var(--text-faint);
}
.sp-counter.counter-max { color: var(--danger); }

.sp-imagePicker {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 110px;
    border: 1.5px dashed var(--border-strong);
    border-radius: var(--radius-sm);
    background: var(--card-2);
    color: var(--text-dim);
    cursor: pointer;
    transition: all .18s ease;
    overflow: hidden;
    font-weight: 600;
    font-size: 0.86rem;
}
.sp-imagePicker:hover {
    border-color: var(--accent);
    color: #a9bcff;
    background: var(--accent-soft);
}
.sp-imagePicker .image {
    max-height: 240px;
    width: 100%;
    object-fit: cover;
    border-radius: var(--radius-sm);
}
.sp-fileInput { display: none; }

.sp-postBtn {
    align-self: flex-end;
    border: none;
    background: linear-gradient(135deg, var(--accent), var(--accent-2));
    color: #fff;
    font-size: 0.9rem;
    font-weight: 700;
    padding: 12px 28px;
    border-radius: 999px;
    cursor: pointer;
    box-shadow: 0 8px 22px -10px rgba(108,140,255,0.95);
    transition: transform .18s ease, box-shadow .18s ease, opacity .18s ease;
}
.sp-postBtn:hover {
    transform: translateY(-1px);
    box-shadow: 0 12px 28px -10px rgba(108,140,255,1);
}
.sp-postBtn:active { transform: translateY(0); }
.sp-postBtn:disabled {
    opacity: .5;
    cursor: not-allowed;
    transform: none;
}

/* ---------- Global Loading Overlay ---------- */
.sp-loadingBg {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: rgba(5,8,15,0.74);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
}
.sp-loadingBg.hidden { display: none; }

.sp-spinner {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 3px solid var(--border-strong);
    border-top-color: var(--accent);
    animation: spSpin .8s linear infinite;
}
@keyframes spSpin { to { transform: rotate(360deg); } }

.sp-spinner-content {
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--text);
}

.clickable { cursor: pointer; }
.hidden { display: none; }

/* ---------- Responsive (Mobile) ---------- */
@media (max-width: 640px) {
    .sp-header {
        flex-direction: column;
        align-items: stretch;
        gap: 10px;
        padding: 10px 2px;
    }
    .sp-navs { width: 100%; }
    .sp-nav {
        flex: 1;
        text-align: center;
        padding: 8px 10px;
        font-size: 0.78rem;
    }
    .sp-post { padding: 14px; }
    .sp-feet {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
    }
    .sp-reactions { width: 100%; }
    .sp-likes, .sp-dislikes { flex: 1; text-align: center; }
    .sp-postBtn { align-self: stretch; text-align: center; }
}
`;

/* ---------------- Components ---------------- */

const Bar = ({ Content, name }) => {
    const currentBar = useContext(currentBarContext);
    return (
        <div
            className="sp-bar"
            style={{ display: name === currentBar ? "flex" : "none" }}
        >
            {Content}
        </div>
    );
};

const Button = ({ name, click, content }) => {
    const currentBar = useContext(currentBarContext);
    const active = currentBar === name;
    return (
        <button
            type="button"
            className={active ? "sp-nav active-nav clickable" : "sp-nav clickable"}
            name={name}
            onClick={click}
        >
            {content ?? name}
        </button>
    );
};

const Image = ({ src }) => {
    const [loaded, setLoaded] = useState(false);
    const [imgSrc, setImgSrc] = useState(src);

    useEffect(() => {
        setLoaded(false);
        setImgSrc(src);
    }, [src]);

    useEffect(() => {
        let interval;
        if (loaded === "error") {
            interval = setInterval(() => {
                setImgSrc(`${src}${src.includes("?") ? "&" : "?"}t=${Date.now()}`);
            }, 800);
        }
        return () => clearInterval(interval);
    }, [loaded, src]);

    return (
        <img
            className={
                loaded === true
                    ? "image"
                    : loaded === "error"
                    ? "error-image image"
                    : "loading-image image"
            }
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded("error")}
            src={imgSrc}
            alt=""
            loading="lazy"
        />
    );
};

const ImagePicker = ({ onSelect }) => {
    const [imageUrl, setImageUrl] = useState(null);
    const fileInput = useRef();

    const handleChange = e => {
        const file = e.target.files?.[0];
        if (file) {
            if (!file.type.startsWith("image/")) {
                alert("Please select a valid image file");
                e.target.value = "";
                return;
            }
            if (onSelect) onSelect(file);
            const url = URL.createObjectURL(file);
            setImageUrl(url);
            e.target.value = "";
        }
    };

    const selectFile = () => {
        if (fileInput.current) {
            setImageUrl(null);
            fileInput.current.click();
        }
    };

    return (
        <div className="sp-imagePicker clickable" onClick={selectFile}>
            <input
                ref={fileInput}
                type="file"
                className="sp-fileInput"
                accept="image/*"
                onChange={handleChange}
                hidden
            />
            {!imageUrl ? <span>Select Image 🖼️</span> : <Image src={imageUrl} />}
        </div>
    );
};

const Spinner = ({ content, loading = true }) => {
    return loading ? (
        <>
            <div className="sp-spinner"></div>
            {content && <span className="sp-spinner-content">{content}</span>}
        </>
    ) : null;
};

const PostSkeleton = () => (
    <div className="sp-skeleton" aria-hidden="true">
        <div className="sp-sk-row">
            <div className="sp-sk-avatar"></div>
            <div className="sp-sk-line sp-sk-w40"></div>
        </div>
        <div className="sp-sk-media"></div>
        <div className="sp-sk-line sp-sk-w80"></div>
        <div className="sp-sk-line sp-sk-w60"></div>
        <div className="sp-sk-row" style={{ justifyContent: "space-between" }}>
            <div className="sp-sk-line sp-sk-w25"></div>
            <div className="sp-sk-line sp-sk-w25"></div>
        </div>
    </div>
);

const Post = ({ post, setPosts }) => {
    const { author, _id, image, createdAt, likes, dislikes } = post;
    const [content, setcontent] = useState(() =>
        shortenText(post.content, maxContentToShow)
    );

    useEffect(() => {
        setcontent(shortenText(post.content, maxContentToShow));
    }, [post.content]);

    const toggleContent = () => {
        if (content.isShorten) {
            setcontent({ text: post.content, isShorten: false });
        } else {
            setcontent(shortenText(post.content, maxContentToShow));
        }
    };

    const likeTimerRef = useRef(null);

    const likePost = useCallback(
        positive => {
            clearTimeout(likeTimerRef.current);
            likeTimerRef.current = setTimeout(async () => {
                try {
                    const { data } = await axios.post(
                        `${endpoints.likePost}?positive=${positive}&_id=${_id}`
                    );
                    const { liked } = data;
                    if (liked) {
                        setPosts(prev =>
                            prev.map(p =>
                                p._id === _id
                                    ? {
                                          ...p,
                                          likes: positive
                                              ? (p.likes || 0) + 1
                                              : p.likes,
                                          dislikes: !positive
                                              ? (p.dislikes || 0) + 1
                                              : p.dislikes
                                      }
                                    : p
                            )
                        );
                    }
                } catch {
                    /* silent like failure */
                }
            }, timerDelay);
        },
        [_id, setPosts]
    );

    useEffect(() => () => clearTimeout(likeTimerRef.current), []);

    const copyPost = useCallback(() => {
        const url = `${endpoints.copyPost}?_id=${_id}&type=app`;
        if (navigator.clipboard) {
            navigator.clipboard
                .writeText(url)
                .then(() =>
                    alert("Post link copied to clipboard, share link to others")
                )
                .catch(() => alert("Failed to copy link"));
        }
    }, [_id]);

    const initial = (author || "A").trim().charAt(0).toUpperCase();
    const showImage = isValidImageSrc(image);

    return (
        <article className={dislikes >= blurDislikes ? "sp-post blured" : "sp-post"}>
            <div className="sp-head">
                <div className="sp-author-wrap">
                    <div className="sp-avatar">{initial}</div>
                    <span className="sp-author">{author || "Anonymous"}</span>
                </div>
                {navigator.clipboard && (
                    <button
                        type="button"
                        onClick={copyPost}
                        className="sp-copy clickable"
                    >
                        copy 📍
                    </button>
                )}
            </div>

            {showImage && (
                <div className="sp-media">
                    <Image src={image} />
                </div>
            )}

            <div onClick={toggleContent} className="sp-content clickable">
                {content.text}
            </div>

            <div className="sp-feet">
                <span className="sp-date">{formatTime(createdAt)}</span>
                <div className="sp-reactions">
                    <button
                        type="button"
                        onClick={() => likePost(true)}
                        className="sp-likes clickable"
                    >
                        ♥️ {likes || 0}
                    </button>
                    <button
                        type="button"
                        onClick={() => likePost(false)}
                        className="sp-dislikes clickable"
                    >
                        👎 {dislikes || 0}
                    </button>
                </div>
            </div>
        </article>
    );
};

/* ---------------- App ---------------- */

const App = () => {
    const [currentBar, setCurrentBar] = useState("post");
    const [postContent, setPostContent] = useState("");
    const [postImage, setPostImage] = useState();
    const [authorName, setAuthorName] = useState(getAuthorName());
    const [posting, setPosting] = useState(false);
    const [posts, setPosts] = useState([]);
    const [loadedPost, setLoadedPost] = useState([]);
    const [initialLoading, setInitialLoading] = useState(true);
    const [loadingPost, setLoadingPost] = useState(false);
    const [hasMore, setHasMore] = useState(true);

    const isMaxContentHitted = () => postContent.length >= maxPostContentLength;

    const postInput = useRef();
    useLayoutEffect(() => {
        const breaks = postContent.split("\n").length;
        if (postInput.current) {
            postInput.current.style.minHeight = breaks >= 3 ? "200px" : "110px";
        }
    }, [postContent]);

    const makePost = async () => {
        if (posting) return;
        const cleanContent = sanitizeText(postContent);
        const cleanAuthor = sanitizeText(authorName).slice(0, maxAuthorName);

        if (!cleanContent.trim()) {
            alert("Post content cannot be empty");
            return;
        }
        if (!cleanAuthor.trim()) {
            alert("Please enter an author name");
            return;
        }

        setPosting(true);
        const postData = {
            createdAt: Date.now(),
            content: cleanContent,
            author: cleanAuthor,
            image: postImage
        };

        const pData = new FormData();
        for (const k in postData) {
            if (postData[k] !== undefined) pData.append(k, postData[k]);
        }

        try {
            const { data } = await axios.post(endpoints.makePost, pData);
            const { posted, post } = data;
            if (posted && post) {
                setPosts(prev => [post, ...prev]);
                setLoadedPost(prev => [...prev, post._id]);
                setCurrentBar("post");
                setPostContent("");
                setPostImage(undefined);
                setAuthorName(getAuthorName());
            } else {
                alert(data.message || "Failed to post");
            }
        } catch {
            alert("Network error - posting failed");
        } finally {
            setPosting(false);
        }
    };

    const fetchPost = useCallback(
        async cb => {
            if (loadingPost || !hasMore) return;
            setLoadingPost(true);

            try {
                const { data } = await axios.post(endpoints.loadPost, {
                    limit: postLoadLimit,
                    loadedPost
                });

                const { found } = data;
                const incoming = (data.posts || []).filter(
                    p => p && !loadedPost.includes(p._id)
                );

                if (incoming.length) {
                    setPosts(pts => [...pts, ...incoming]);
                    setLoadedPost(pts => [...pts, ...incoming.map(p => p._id)]);
                    if (incoming.length < postLoadLimit) setHasMore(false);
                    if (cb) cb();
                } else if (!found) {
                    setHasMore(false);
                } else {
                    setHasMore(false);
                }
            } catch (err) {
                console.error("Error loading posts", err);
            } finally {
                setLoadingPost(false);
                setInitialLoading(false);
            }
        },
        [loadingPost, loadedPost, hasMore]
    );

    const postBar = useRef();
    const sentinelRef = useRef();
    const fetchTimerRef = useRef(null);

    const throttledFetch = useCallback(() => {
        clearTimeout(fetchTimerRef.current);
        fetchTimerRef.current = setTimeout(() => {
            fetchPost();
        }, timerDelay);
    }, [fetchPost]);

    useEffect(() => {
        localStorage.setItem("authorName", sanitizeText(authorName).slice(0, maxAuthorName));
    }, [authorName]);

    /* Initial load */
    useEffect(() => {
        fetchPost();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    /* Infinite scroll with IntersectionObserver */
    useEffect(() => {
        const root = postBar.current;
        const target = sentinelRef.current;
        if (!root || !target || currentBar !== "post") return;

        const observer = new IntersectionObserver(
            entries => {
                if (entries[0]?.isIntersecting && !loadingPost && hasMore) {
                    throttledFetch();
                }
            },
            { root, rootMargin: "320px 0px" }
        );
        observer.observe(target);
        return () => observer.disconnect();
    }, [currentBar, loadingPost, hasMore, throttledFetch]);

    /* Scroll fallback */
    const [postScrolledEnd, setPostScrolledEnd] = useState(false);
    useEffect(() => {
        if (!postBar.current) return;
        const handler = () => setPostScrolledEnd(scrolledEnd(postBar.current));
        const el = postBar.current;
        el.addEventListener("scroll", handler, { passive: true });
        return () => el.removeEventListener("scroll", handler);
    }, [currentBar]);

    useEffect(() => () => clearTimeout(fetchTimerRef.current), []);

    const skeletons = useMemo(() => Array.from({ length: 6 }), []);
    const showInitialSkeletons = initialLoading && posts.length === 0;

    return (
        <currentBarContext.Provider value={currentBar}>
            <style>{CSS}</style>
            <div className="sp-app">
                <div className="sp-shell">
                    <header className="sp-header">
                        <div className="sp-brand">
                            <div className="sp-logo">S</div>
                            <span className="sp-appName">{appName.trim()}</span>
                        </div>
                        <nav className="sp-navs">
                            <Button
                                name="post"
                                click={() => setCurrentBar("post")}
                            />
                            <Button
                                name="composer"
                                click={() => setCurrentBar("composer")}
                            />
                            <Button
                                name="Go Home"
                                click={() => {
                                    location.href = endpoints.homePage;
                                }}
                            />
                        </nav>
                    </header>

                    <main className="sp-main">
                        <Bar
                            name="post"
                            Content={
                                <>
                                    <div className="sp-bar-head">
                                        <h3 className="sp-title">Feed</h3>
                                        <span className="sp-subtitle">
                                            {posts.length
                                                ? `${posts.length} loaded`
                                                : ""}
                                        </span>
                                    </div>

                                    <div className="sp-posts" ref={postBar}>
                                        {showInitialSkeletons ? (
                                            skeletons.map((_, i) => (
                                                <PostSkeleton key={i} />
                                            ))
                                        ) : posts.length ? (
                                            <>
                                                {posts.map((p, i) => (
                                                    <Post
                                                        key={p._id || i}
                                                        post={p}
                                                        setPosts={setPosts}
                                                    />
                                                ))}
                                                {loadingPost && (
                                                    <>
                                                        <PostSkeleton />
                                                        <PostSkeleton />
                                                    </>
                                                )}
                                                {hasMore ? (
                                                    <div
                                                        ref={sentinelRef}
                                                        className="sp-end"
                                                    >
                                                        {loadingPost
                                                            ? "Loading more posts..."
                                                            : "Scroll for more"}
                                                    </div>
                                                ) : (
                                                    <div className="sp-end">
                                                        You reached the end ✨
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <div className="sp-empty">
                                                <span>
                                                    No posts loaded yet ⛔
                                                </span>
                                                <Spinner loading />
                                            </div>
                                        )}
                                    </div>

                                    {hasMore &&
                                    (postScrolledEnd || loadingPost) ? (
                                        <button
                                            type="button"
                                            onClick={() => fetchPost()}
                                            className={
                                                !loadingPost
                                                    ? "sp-loading-btn clickable"
                                                    : "sp-loading-btn inactive"
                                            }
                                            disabled={loadingPost}
                                        >
                                            {!loadingPost
                                                ? "Load More"
                                                : "Loading More..."}
                                        </button>
                                    ) : null}
                                </>
                            }
                        />

                        <Bar
                            name="composer"
                            Content={
                                <>
                                    <div className="sp-bar-head">
                                        <h3 className="sp-title">
                                            Create a Post
                                        </h3>
                                    </div>
                                    <div className="sp-composer-wrap">
                                        <div className="sp-composer-box">
                                            <textarea
                                                ref={postInput}
                                                value={postContent}
                                                onChange={e => {
                                                    const val = sanitizeText(
                                                        e.target.value
                                                    );
                                                    if (
                                                        val.length <=
                                                        maxPostContentLength
                                                    ) {
                                                        setPostContent(val);
                                                    }
                                                }}
                                                maxLength={
                                                    maxPostContentLength + 1
                                                }
                                                placeholder="Enter Your Message"
                                                className={
                                                    isMaxContentHitted()
                                                        ? "sp-composer invalid"
                                                        : "sp-composer"
                                                }
                                            />

                                            <span
                                                className={
                                                    isMaxContentHitted()
                                                        ? "sp-counter counter-max"
                                                        : "sp-counter"
                                                }
                                            >
                                                {isMaxContentHitted()
                                                    ? `Max: ${maxPostContentLength}`
                                                    : `Remain ${
                                                          maxPostContentLength -
                                                          postContent.length
                                                      }`}
                                            </span>

                                            <ImagePicker
                                                onSelect={fl => setPostImage(fl)}
                                            />

                                            <input
                                                value={authorName}
                                                onChange={e => {
                                                    const v = sanitizeText(
                                                        e.target.value
                                                    );
                                                    if (
                                                        v.length <=
                                                        maxAuthorName
                                                    ) {
                                                        setAuthorName(v);
                                                    }
                                                }}
                                                maxLength={maxAuthorName}
                                                type="text"
                                                className="sp-authorInput"
                                                placeholder="Enter Author Name..."
                                            />

                                            {postContent.length <
                                                maxPostContentLength &&
                                            authorName.length <
                                                maxAuthorName &&
                                            !posting ? (
                                                <button
                                                    type="button"
                                                    className={
                                                        sanitizeText(
                                                            postContent
                                                        ).trim() !== "" &&
                                                        sanitizeText(
                                                            authorName
                                                        ).trim() !== ""
                                                            ? "sp-postBtn clickable"
                                                            : "sp-postBtn"
                                                    }
                                                    disabled={
                                                        sanitizeText(
                                                            postContent
                                                        ).trim() === "" ||
                                                        sanitizeText(
                                                            authorName
                                                        ).trim() === ""
                                                    }
                                                    onClick={makePost}
                                                >
                                                    Make Post
                                                </button>
                                            ) : null}
                                        </div>
                                    </div>

                                    <div
                                        className={
                                            posting
                                                ? "sp-loadingBg"
                                                : "sp-loadingBg hidden"
                                        }
                                    >
                                        <Spinner content="Making Post 📬" />
                                    </div>
                                </>
                            }
                        />
                    </main>
                </div>
            </div>
        </currentBarContext.Provider>
    );
};

export default App;
